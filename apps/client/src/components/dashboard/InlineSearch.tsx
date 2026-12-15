"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Disc3, Plus, Search } from "lucide-react";
import { findLibraryTrack, musicLibrary, type YoutubeTrack } from "@beatsync/shared";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { sendWSRequest } from "@/utils/ws";

type Discovery = { songs: YoutubeTrack[]; playlists: { id: string; title: string }[] };
const artwork = [
  "from-emerald-800 to-teal-300",
  "from-indigo-900 to-fuchsia-400",
  "from-rose-950 to-orange-400",
  "from-blue-950 to-sky-400",
  "from-violet-950 to-rose-400",
  "from-lime-950 to-yellow-300",
];

export function InlineSearch() {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<{ query: string; data: Discovery }>();
  const input = useRef<HTMLInputElement>(null);
  const canAdd = useCanMutate();
  const socket = useGlobalStore((state) => state.socket);
  const queue = useGlobalStore((state) => state.audioSources);
  const selectedUrl = useGlobalStore((state) => state.selectedAudioUrl);
  const current = selectedUrl ? findLibraryTrack(selectedUrl) : undefined;
  const term = query.trim();
  const discoveryQuery = term || current?.title.split(" - ")[0] || "";
  const tracks = musicLibrary.filter((track) => track.title.toLowerCase().includes(term.toLowerCase()));
  const discovery = response?.query === discoveryQuery ? response.data : undefined;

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
    if (!discoveryQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await fetch("/api/youtube?" + new URLSearchParams({ q: discoveryQuery }), {
          signal: controller.signal,
        });
        if (!result.ok) return;
        const data: Discovery = await result.json();
        if (!controller.signal.aborted) setResponse({ query: discoveryQuery, data });
      } catch {
        // The audio library is available independently of discovery.
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [discoveryQuery]);

  return (
    <section aria-label="Music search" className="space-y-5">
      <div className="flex items-center gap-3 rounded-full bg-black/35 px-4 ring-1 ring-white/15 focus-within:ring-emerald-300">
        <Search size={19} className="text-emerald-200" />
        <input
          ref={input}
          type="search"
          className="min-w-0 flex-1 bg-transparent py-3 outline-none placeholder:text-neutral-400"
          placeholder="Find a track or artist"
          aria-label="Search music"
          maxLength={160}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <kbd className="hidden rounded border border-white/15 px-2 text-xs text-neutral-400 sm:block">⌘ K</kbd>
      </div>
      <div>
        <h2 className="mb-3 text-lg font-semibold">{term ? "Playable matches" : "BeatSync collection"}</h2>
        {!tracks.length && (
          <p className="text-sm text-neutral-300">No audio tracks match. Try another search or upload a file.</p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {tracks.map((track) => {
            const added = queue.some((item) => item.source.url === track.url);
            const [artist, title] = track.title.includes(" - ") ? track.title.split(" - ", 2) : ["", track.title];
            return (
              <article key={track.url} className="group rounded-2xl bg-neutral-900/90 p-2.5 ring-1 ring-white/10">
                <div
                  className={
                    "relative grid aspect-[1.8] place-items-center rounded-xl bg-gradient-to-br " +
                    artwork[musicLibrary.indexOf(track) % artwork.length]
                  }
                >
                  <Disc3 aria-hidden="true" className="h-1/2 w-1/2 text-white/70" strokeWidth={1} />
                  <button
                    type="button"
                    className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-full bg-emerald-300 text-neutral-950 shadow-md hover:bg-emerald-200 disabled:opacity-55"
                    aria-label={added ? title + " added" : "Add " + title}
                    disabled={added || !canAdd || socket?.readyState !== 1}
                    onClick={() =>
                      socket && sendWSRequest({ ws: socket, request: { type: "ADD_LIBRARY_TRACK", url: track.url } })
                    }
                  >
                    {added ? <span aria-hidden="true">✓</span> : <Plus size={19} />}
                  </button>
                </div>
                <p className="mt-2 truncate text-sm font-medium" title={title}>
                  {title}
                </p>
                {artist && <p className="truncate text-xs text-neutral-400">{artist}</p>}
              </article>
            );
          })}
        </div>
      </div>
      {discovery && (discovery.songs.length > 0 || discovery.playlists.length > 0) && (
        <details className="rounded-xl bg-black/30 px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">
            {term ? "Explore on YouTube Music" : "Related songs and playlists on YouTube Music"}
          </summary>
          <div className="mt-2 space-y-1">
            {[
              ...discovery.songs
                .slice(0, 5)
                .map((song) => ({ ...song, url: "https://music.youtube.com/watch?v=" + encodeURIComponent(song.id) })),
              ...discovery.playlists.map((playlist) => ({
                ...playlist,
                url: "https://music.youtube.com/playlist?list=" + encodeURIComponent(playlist.id),
              })),
            ].map((item) => (
              <a
                className="flex items-center justify-between gap-3 rounded py-1.5 text-sm text-neutral-300 hover:text-emerald-200"
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <span className="truncate">{item.title}</span>
                <ArrowUpRight size={15} className="shrink-0" />
              </a>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
