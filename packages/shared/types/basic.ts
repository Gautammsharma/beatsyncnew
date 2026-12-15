import { z } from "zod";
import { CHAT_CONSTANTS } from "../constants";

export const YoutubeTrackSchema = z.object({ id: z.string().regex(/^[\w-]{11}$/), title: z.string().min(1).max(300), artist: z.string().max(300) });
export type YoutubeTrack = z.infer<typeof YoutubeTrackSchema>;

export const YoutubePlaybackSchema = z.object({
  videoId: YoutubeTrackSchema.shape.id,
  playing: z.boolean(),
  positionSeconds: z.number().min(0).max(86400),
  executeAt: z.number(),
});
export type YoutubePlayback = z.infer<typeof YoutubePlaybackSchema>;

export const GRID = {
  SIZE: 100,
  ORIGIN_X: 50,
  ORIGIN_Y: 50,
  CLIENT_RADIUS: 25,
} as const;

export const PositionSchema = z.object({
  x: z.number().min(0).max(GRID.SIZE),
  y: z.number().min(0).max(GRID.SIZE),
});
export type PositionType = z.infer<typeof PositionSchema>;

export const AudioSourceSchema = z.object({
  url: z.string(),
});
export type AudioSourceType = z.infer<typeof AudioSourceSchema>;

export const ChatMessageSchema = z.object({
  id: z.number(),
  clientId: z.string(),
  username: z.string(),
  text: z.string().max(CHAT_CONSTANTS.MAX_MESSAGE_LENGTH),
  timestamp: z.number(),
  countryCode: z.string().optional(),
  isCreator: z.boolean().default(false),
});
export type ChatMessageType = z.infer<typeof ChatMessageSchema>;
