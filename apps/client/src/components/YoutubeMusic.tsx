"use client";
import { useEffect, useState } from "react";
import YouTube from "react-youtube";
import { Music2, Plus, X } from "lucide-react";
import { YoutubeTrackSchema, type YoutubeTrack } from "@beatsync/shared";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { useYoutubeQueue } from "@/store/youtube";
import { sendWSRequest } from "@/utils/ws";

type Catalog = { songs: YoutubeTrack[]; playlists: { id: string; title: string; artist: string }[] };
const historyKey = "beatsync.youtube.last-listened";
const button = "rounded-md border border-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-800 disabled:opacity-50";

export function YoutubeMusic() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [seed, setSeed] = useState<YoutubeTrack | null>(null);
  const [active, setActive] = useState<YoutubeTrack | null>(null);
  const [response, setResponse] = useState<{ key: string; data?: Catalog; error?: string } | null>(null);
  const [playerError, setPlayerError] = useState(false);
  const [retry, setRetry] = useState(0);
  const tracks = useYoutubeQueue((s) => s.tracks);
  const socket = useGlobalStore((s) => s.socket);
  const canAdd = useCanMutate();
  function openCatalog() {
    setOpen(true);
    try {
      const previous = YoutubeTrackSchema.safeParse(JSON.parse(localStorage.getItem(historyKey) || "null"));
      if (previous.success) setSeed(previous.data);
    } catch {
      /* Storage may be disabled. */
    }
  }
  const requestKey = JSON.stringify([query, seed?.id, retry]);
  const results = response?.key === requestKey ? response.data : undefined;
  const error = response?.key === requestKey ? response.error : undefined;
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query || seed?.artist || "pop hits" });
    if (!query && seed) params.set("seed", seed.id);

    fetch("/api/youtube?" + params, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data: Catalog = await r.json();
        if (!controller.signal.aborted) setResponse({ key: requestKey, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse({ key: requestKey, error: "Couldn’t load YouTube Music." });
      });
    return () => controller.abort();
  }, [open, query, seed, requestKey]);
  function play(track: YoutubeTrack) {
    setPlayerError(false);
    setActive(track);
  }
  const heading = query ? "Results for “" + query + "”" : seed ? "Because you played " + seed.title : "Discover music";
  return (
    <>
      <button
        className="flex items-center gap-2 self-start px-4 py-2 text-sm font-medium text-white hover:text-red-300"
        onClick={openCatalog}
      >
        <Music2 size={16} /> YouTube Music
      </button>
      {open && (
        <section
          aria-label="YouTube Music"
          className="fixed inset-0 z-50 overflow-auto bg-neutral-950 text-white p-4 sm:p-8"
        >
          <div className="mx-auto max-w-3xl space-y-6">
            <header className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold">YouTube Music</h2>
              <button
                aria-label="Close YouTube Music"
                className={button}
                onClick={() => {
                  setOpen(false);
                  setActive(null);
                }}
              >
                <X size={20} />
              </button>
            </header>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(input.trim());
              }}
            >
              <input
                aria-label="Song or artist"
                maxLength={160}
                placeholder="Search songs or artists"
                className="min-w-0 flex-1 rounded-md bg-neutral-900 px-3 py-2"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button className={button}>Search</button>
            </form>
            {query && (
              <button
                className={button}
                onClick={() => {
                  setInput("");
                  setQuery("");
                }}
              >
                Back to suggestions
              </button>
            )}
            {active && (
              <div>
                <h3 className="mb-2 font-medium">Playing on this device · {active.title}</h3>
                <YouTube
                  key={active.id}
                  videoId={active.id}
                  iframeClassName="aspect-video w-full h-auto min-h-[200px]"
                  opts={{ playerVars: { autoplay: 1 } }}
                  onPlay={() => {
                    if (seed?.id !== active.id) {
                      setSeed(active);
                      try {
                        localStorage.setItem(historyKey, JSON.stringify(active));
                      } catch {
                        /* Storage may be disabled. */
                      }
                    }
                  }}
                  onError={() => setPlayerError(true)}
                  onEnd={() => {
                    const index = tracks.findIndex((t) => t.id === active.id);
                    if (index >= 0 && tracks[index + 1]) play(tracks[index + 1]);
                  }}
                />
                {playerError && (
                  <a
                    className="underline"
                    href={"https://music.youtube.com/watch?v=" + active.id}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Playback unavailable here. Open in YouTube Music
                  </a>
                )}
              </div>
            )}
            <section>
              <h3 className="font-semibold">Room queue · {tracks.length}</h3>
              {!tracks.length && <p className="text-sm text-neutral-400">Add a song to share it with this room.</p>}
              {tracks.map((t) => (
                <button className="block py-1.5 text-left hover:underline" key={t.id} onClick={() => play(t)}>
                  ▷ {t.title} · {t.artist}
                </button>
              ))}
            </section>
            <section>
              <h3 className="text-lg font-semibold">{heading}</h3>
              {error ? (
                <p role="alert">
                  {error}{" "}
                  <button className={button} onClick={() => setRetry((r) => r + 1)}>
                    Retry
                  </button>
                </p>
              ) : !results ? (
                <p role="status">Finding music…</p>
              ) : (
                <>
                  {!results.songs.length && <p>No songs found.</p>}
                  {results.songs.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 border-b border-neutral-800 py-2">
                      <button className="min-w-0 flex-1 text-left" onClick={() => play(t)}>
                        <span className="block truncate">{t.title}</span>
                        <span className="block text-sm text-neutral-400">{t.artist}</span>
                      </button>
                      <button
                        className={button}
                        disabled={
                          !canAdd ||
                          socket?.readyState !== 1 ||
                          tracks.length >= 100 ||
                          tracks.some((s) => s.id === t.id)
                        }
                        onClick={() =>
                          socket && sendWSRequest({ ws: socket, request: { type: "ADD_YOUTUBE_TRACK", track: t } })
                        }
                      >
                        {tracks.some((s) => s.id === t.id) ? (
                          "Added"
                        ) : (
                          <span className="flex items-center gap-1">
                            <Plus size={14} /> Queue
                          </span>
                        )}
                      </button>
                    </div>
                  ))}
                  {!!results.playlists.length && (
                    <section className="pt-5">
                      <h3 className="font-semibold">Suggested playlists</h3>
                      {results.playlists.map((p) => (
                        <a
                          className="block py-2 hover:underline"
                          key={p.id}
                          href={"https://music.youtube.com/playlist?list=" + encodeURIComponent(p.id)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {p.title} ↗
                        </a>
                      ))}
                    </section>
                  )}
                </>
              )}
            </section>
          </div>
        </section>
      )}
    </>
  );
}
