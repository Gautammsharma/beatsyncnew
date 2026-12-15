import { create } from "zustand";
import type { YoutubeTrack } from "@beatsync/shared";

export const useYoutubeQueue = create<{ tracks: YoutubeTrack[] }>(() => ({ tracks: [] }));
