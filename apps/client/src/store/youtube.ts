import { create } from "zustand";
import type { YoutubePlayback, YoutubeTrack } from "@beatsync/shared";

export const useYoutubeQueue = create<{
  tracks: YoutubeTrack[];
  playback: YoutubePlayback | null;
  lastPlayed: YoutubeTrack | null;
}>(() => ({ tracks: [], playback: null, lastPlayed: null }));

export const youtubeHistoryKey = "beatsync.youtube.last-listened";
