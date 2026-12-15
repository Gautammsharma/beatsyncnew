"use client";

import { useEffect, useRef, useState } from "react";
import YouTube, { type YouTubePlayer } from "react-youtube";
import { epochNow, type YoutubePlayback, type YoutubeTrack } from "@beatsync/shared";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { useYoutubeQueue, youtubeHistoryKey } from "@/store/youtube";
import { sendWSRequest } from "@/utils/ws";

export function controlYoutube(videoId: string, action: "play" | "pause" | "resume" | "end", expectedAt?: number) {
  const socket = useGlobalStore.getState().socket;
  if (socket?.readyState === 1)
    sendWSRequest({ ws: socket, request: { type: "CONTROL_YOUTUBE", videoId, action, expectedAt } });
}

const options = { playerVars: { playsinline: 1, controls: 0 } } as const;

export function YoutubePlayer({ track, playback }: { track: YoutubeTrack; playback: YoutubePlayback }) {
  const [player, setPlayer] = useState<YouTubePlayer>();
  const [started, setStarted] = useState(false);
  const [error, setError] = useState(false);
  const offset = useGlobalStore((s) => s.offsetEstimate);
  const volume = useGlobalStore((s) => s.globalVolume);
  const canControl = useCanMutate();
  const tracks = useYoutubeQueue((s) => s.tracks);
  const index = tracks.findIndex((song) => song.id === track.id);
  const applied = useRef<number>(0);

  useEffect(() => {
    if (player) void player.setVolume(volume * 100);
  }, [player, volume]);

  useEffect(() => {
    if (!player || error) return;
    let disposed = false;
    const sync = async () => {
      const position =
        playback.positionSeconds +
        (playback.playing ? Math.max(0, epochNow() + offset - playback.executeAt) / 1000 : 0);
      const state = await player.getPlayerState();
      if (disposed) return;
      if (applied.current !== playback.executeAt) {
        applied.current = playback.executeAt;
        if (playback.playing) {
          if (state === -1 || state === 5) await player.loadVideoById({ videoId: track.id, startSeconds: position });
          else {
            await player.seekTo(position, true);
            if (!disposed) await player.playVideo();
          }
        } else {
          await player.pauseVideo();
        }
      } else if (playback.playing && state === 1) {
        const actual = await player.getCurrentTime();
        const duration = await player.getDuration();
        if (!disposed && position < duration && Math.abs(actual - position) > 1.5) await player.seekTo(position, true);
      }
    };
    const tick = () => {
      if (epochNow() + offset >= playback.executeAt) void sync().catch(() => {});
    };
    const timer = setTimeout(tick, Math.max(0, Math.ceil(playback.executeAt - epochNow() - offset)));
    const interval = setInterval(tick, 2000);
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [error, offset, playback, player, track.id]);

  return (
    <section aria-label="YouTube room player" className="flex flex-wrap items-center justify-center gap-4">
      <YouTube
        videoId={track.id}
        title={track.title}
        opts={options}
        iframeClassName="h-[200px] w-[min(80vw,356px)]"
        onReady={(event) => setPlayer(event.target)}
        onPlay={() => {
          setStarted(true);
          useYoutubeQueue.setState({ lastPlayed: track });
          try {
            localStorage.setItem(youtubeHistoryKey, JSON.stringify(track));
          } catch {
            /* Storage may be disabled. */
          }
        }}
        onEnd={() => {
          if (canControl && playback.playing) controlYoutube(track.id, "end", playback.executeAt);
        }}
        onError={() => setError(true)}
      />
      <div className="text-center">
        <p className="font-medium">{track.title}</p>
        <p className="text-sm text-neutral-400">{track.artist}</p>
        {error ? (
          <p role="alert" className="text-sm text-neutral-300">
            YouTube can’t play this track here. Choose another song.
          </p>
        ) : (
          !started &&
          playback.playing && (
            <button
              className="my-2 rounded-md bg-white px-3 py-1.5 text-sm text-black"
              disabled={!player}
              onClick={() => {
                void player?.playVideo();
              }}
            >
              Enable playback on this device
            </button>
          )
        )}
        <div className="mt-2 flex justify-center gap-3 text-sm">
          <button
            disabled={!canControl || index < 1}
            className="disabled:opacity-40"
            onClick={() => controlYoutube(tracks[index - 1].id, "play")}
          >
            Previous
          </button>
          <button
            disabled={!canControl}
            className="rounded-md bg-neutral-800 px-3 py-1 disabled:opacity-40"
            onClick={() => controlYoutube(track.id, playback.playing ? "pause" : "resume", playback.executeAt)}
          >
            {playback.playing ? "Pause for room" : "Play for room"}
          </button>
          <button
            disabled={!canControl || !tracks[index + 1]}
            className="disabled:opacity-40"
            onClick={() => controlYoutube(tracks[index + 1].id, "play")}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
