"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { YoutubeTrackSchema, type YoutubeTrack } from "@beatsync/shared";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { useYoutubeQueue, youtubeHistoryKey } from "@/store/youtube";
import { sendWSRequest } from "@/utils/ws";

type Catalog = { songs: YoutubeTrack[]; playlists: { id: string; title: string }[] };

export function InlineSearch() {
  const [query, setQuery] = useState("");
  const [show, setShow] = useState(false);
  const [result, setResult] = useState<{ key: string; catalog?: Catalog }>();
  const input = useRef<HTMLInputElement>(null);
  const socket = useGlobalStore((s) => s.socket);
  const canAdd = useCanMutate();
  const tracks = useYoutubeQueue((s) => s.tracks);
  const seed = useYoutubeQueue((s) => s.lastPlayed);
  const trimmed = query.trim();
  const key = JSON.stringify([trimmed, trimmed ? null : seed?.id]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && input.current?.offsetWidth) {
        event.preventDefault();
        input.current.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    if (!show) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: trimmed || seed?.artist || "pop hits" });
    if (!trimmed && seed) params.set("seed", seed.id);
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch("/api/youtube?" + params, { signal: controller.signal });
          if (!response.ok) throw new Error("Search failed");
          const catalog: Catalog = await response.json();
          if (!controller.signal.aborted) setResult({ key, catalog });
        } catch {
          if (!controller.signal.aborted) setResult({ key });
        }
      },
      trimmed ? 280 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, seed, show, trimmed]);

  function openSearch() {
    setShow(true);
    if (seed) return;
    try {
      const track = YoutubeTrackSchema.safeParse(JSON.parse(localStorage.getItem(youtubeHistoryKey) || "null"));
      if (track.success) useYoutubeQueue.setState({ lastPlayed: track.data });
    } catch {
      /* Storage may be disabled. */
    }
  }

  return (
    <section
      aria-label="Music search"
      onKeyDown={(event) => {
        if (event.key === "Escape") setShow(false);
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          openSearch();
        }}
        className="flex items-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900 px-3 focus-within:border-neutral-400"
      >
        <Search size={18} className="text-neutral-400" />
        <input
          ref={input}
          type="search"
          className="min-w-0 flex-1 bg-transparent py-3 outline-none"
          placeholder="Search YouTube Music"
          aria-label="Search YouTube Music"
          maxLength={160}
          value={query}
          onFocus={openSearch}
          onChange={(event) => {
            setQuery(event.target.value);
            setShow(true);
          }}
        />
        {show ? (
          <button type="button" aria-label="Close search results" onClick={() => setShow(false)}>
            <X size={18} />
          </button>
        ) : (
          <kbd className="hidden rounded border border-neutral-700 px-2 text-xs text-neutral-400 sm:block">⌘ K</kbd>
        )}
      </form>
      {show && (
        <div className="mt-2 max-h-80 overflow-y-auto rounded-xl border border-neutral-800 bg-neutral-900 p-3">
          {!trimmed && (
            <h3 className="mb-2 text-sm font-medium">{seed ? "Because you played " + seed.title : "Discover music"}</h3>
          )}
          {result?.key !== key ? (
            <p role="status" className="text-sm text-neutral-400">
              Finding music…
            </p>
          ) : !result.catalog ? (
            <p role="alert" className="text-sm text-neutral-400">
              YouTube Music is temporarily unavailable.
            </p>
          ) : (
            <>
              {!result.catalog.songs.length && <p className="text-sm text-neutral-400">No songs found.</p>}
              {result.catalog.songs.map((track) => {
                const added = tracks.some((song) => song.id === track.id);
                return (
                  <div
                    key={track.id}
                    className="flex items-center justify-between gap-3 border-b border-neutral-800 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">{track.title}</span>
                      <span className="block truncate text-sm text-neutral-400">{track.artist}</span>
                    </span>
                    <button
                      type="button"
                      className="flex shrink-0 items-center gap-1 rounded-md bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700 disabled:opacity-50"
                      aria-label={added ? track.title + " added" : "Add " + track.title}
                      disabled={added || !canAdd || socket?.readyState !== 1 || tracks.length >= 100}
                      onClick={() =>
                        socket && sendWSRequest({ ws: socket, request: { type: "ADD_YOUTUBE_TRACK", track } })
                      }
                    >
                      {added ? (
                        "Added"
                      ) : (
                        <>
                          <Plus size={14} /> Add
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
              {!!result.catalog.playlists.length && (
                <div className="pt-3">
                  <h3 className="text-sm font-medium">Playlists</h3>
                  {result.catalog.playlists.map((playlist) => (
                    <a
                      key={playlist.id}
                      target="_blank"
                      rel="noreferrer"
                      href={"https://music.youtube.com/playlist?list=" + encodeURIComponent(playlist.id)}
                      className="block py-1 text-sm text-neutral-300 hover:underline"
                    >
                      {playlist.title} ↗
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
