import { requireCanMutate } from "./middlewares";
import { sendBroadcast } from "@/utils/responses";
import { ClientActionEnum, epochNow } from "@beatsync/shared";
import { handleAudioSourceLoaded } from "@/websocket/handlers/handleAudioSourceLoaded";
import { handleDeleteAudioSources } from "@/websocket/handlers/handleDeleteAudioSources";
import { handleLoadDefaultTracks } from "@/websocket/handlers/handleLoadDefaultTracks";
import { handleSearchMusic } from "@/websocket/handlers/handleSearchMusic";
import { handleSendChatMessage } from "@/websocket/handlers/handleSendChatMessage";
import { handleSendIp } from "@/websocket/handlers/handleSendIp";
import { handleSetAdmin } from "@/websocket/handlers/handleSetAdmin";
import { handleSetPlaybackControls } from "@/websocket/handlers/handleSetPlaybackControls";
import { handleStreamMusic } from "@/websocket/handlers/handleStreamMusic";
import { handleMoveClient } from "@/websocket/handlers/moveClient";
import { handleNTPRequest } from "@/websocket/handlers/ntpRequest";
import { handlePause } from "@/websocket/handlers/pause";
import { handlePlay } from "@/websocket/handlers/play";
import { handleLivenessPong } from "@/websocket/handlers/livenessPong";
import { handleReorderClient } from "@/websocket/handlers/reorderClient";
import { handleSetGlobalVolume } from "@/websocket/handlers/setGlobalVolume";
import { handleSetListeningSource } from "@/websocket/handlers/setListeningSource";
import { handleStartSpatialAudio } from "@/websocket/handlers/startSpatialAudio";
import { handleStopSpatialAudio } from "@/websocket/handlers/stopSpatialAudio";
import { handleReorderAudioSources } from "@/websocket/handlers/handleReorderAudioSources";
import { handleSetMetronome } from "@/websocket/handlers/setMetronome";
import { handleSetLowPassFreq } from "@/websocket/handlers/setLowPassFreq";
import { handleSync } from "@/websocket/handlers/sync";
import type { WebsocketRegistry } from "@/websocket/types";

export const WS_REGISTRY: WebsocketRegistry = {
  [ClientActionEnum.enum.AUDIO_SOURCE_LOADED]: {
    handle: handleAudioSourceLoaded,
    description: "Audio source loaded event",
  },
  [ClientActionEnum.enum.NTP_REQUEST]: {
    handle: handleNTPRequest,
    description: "Time synchronization request for NTP-based sync",
  },
  [ClientActionEnum.enum.PLAY]: {
    handle: handlePlay,
    description: "Schedule play action for synchronized playback",
  },

  [ClientActionEnum.enum.PAUSE]: {
    handle: handlePause,
    description: "Schedule pause action for synchronized playback",
  },

  [ClientActionEnum.enum.START_SPATIAL_AUDIO]: {
    handle: handleStartSpatialAudio,
    description: "Start spatial audio processing loop",
  },

  [ClientActionEnum.enum.STOP_SPATIAL_AUDIO]: {
    handle: handleStopSpatialAudio,
    description: "Stop spatial audio processing and reset gains",
  },

  [ClientActionEnum.enum.REORDER_CLIENT]: {
    handle: handleReorderClient,
    description: "Reorder clients in room for spatial positioning",
  },

  [ClientActionEnum.enum.SET_LISTENING_SOURCE]: {
    handle: handleSetListeningSource,
    description: "Update listening position for spatial audio",
  },

  [ClientActionEnum.enum.MOVE_CLIENT]: {
    handle: handleMoveClient,
    description: "Move client position in spatial audio space",
  },

  [ClientActionEnum.enum.SYNC]: {
    handle: handleSync,
    description: "Sync late-joining client with room state",
  },

  [ClientActionEnum.enum.LOAD_DEFAULT_TRACKS]: {
    handle: handleLoadDefaultTracks,
    description: "Load default tracks into the room if queue is empty",
  },

  [ClientActionEnum.enum.DELETE_AUDIO_SOURCES]: {
    handle: handleDeleteAudioSources,
    description: "Delete audio sources with room prefix (non-default only)",
  },

  [ClientActionEnum.enum.SET_ADMIN]: {
    handle: handleSetAdmin,
    description: "Set admin status for a client",
  },

  [ClientActionEnum.enum.SET_PLAYBACK_CONTROLS]: {
    handle: handleSetPlaybackControls,
    description: "Set playback controls for a room",
  },

  [ClientActionEnum.enum.SEND_IP]: {
    handle: handleSendIp,
    description: "Send IP to server",
  },

  [ClientActionEnum.enum.SEARCH_MUSIC]: {
    handle: handleSearchMusic,
    description: "Search for music",
  },

  [ClientActionEnum.enum.STREAM_MUSIC]: {
    handle: handleStreamMusic,
    description: "Stream music",
  },

  [ClientActionEnum.enum.SET_GLOBAL_VOLUME]: {
    handle: handleSetGlobalVolume,
    description: "Set global volume for all clients in the room",
  },

  [ClientActionEnum.enum.SEND_CHAT_MESSAGE]: {
    handle: handleSendChatMessage,
    description: "Send a chat message to all clients in the room",
  },
  CONTROL_YOUTUBE: {
    handle: ({ ws, server, message }) => {
      const { room } = requireCanMutate(ws);
      const index = room.youtubeTracks.findIndex((track) => track.id === message.videoId);
      if (index < 0) return;
      const current = room.youtubePlayback;
      const executeAt = Math.max(epochNow() + 500, room.getScheduledExecutionTime());
      if (message.action === "play") {
        room.clearAudioLoadingState();
        const native = room.getPlaybackState();
        if (native.type === "playing") {
          const pause = {
            type: "PAUSE" as const,
            audioSource: native.audioSource,
            trackTimeSeconds: Math.max(
              0,
              native.trackPositionSeconds + (executeAt - native.serverTimeToExecute) / 1000
            ),
          };
          if (room.updatePlaybackSchedulePause(pause, executeAt)) {
            sendBroadcast({
              server,
              roomId: ws.data.roomId,
              message: {
                type: "SCHEDULED_ACTION",
                scheduledAction: pause,
                serverTimeToExecute: executeAt,
              },
            });
          }
        }
        room.youtubePlayback = { videoId: message.videoId, playing: true, positionSeconds: 0, executeAt };
      } else {
        if (current?.videoId !== message.videoId || current.executeAt !== message.expectedAt) return;
        if (message.action === "end") {
          if (!current.playing) return;
          const next = room.youtubeTracks[index + 1];
          room.youtubePlayback = next ? { videoId: next.id, playing: true, positionSeconds: 0, executeAt } : null;
        } else {
          const playing = message.action === "resume";
          if (playing === current.playing) return;
          const elapsed = current.playing ? Math.max(0, executeAt - current.executeAt) / 1000 : 0;
          room.youtubePlayback = {
            ...current,
            playing,
            positionSeconds: Math.min(86400, current.positionSeconds + elapsed),
            executeAt,
          };
        }
      }
      room.broadcastYoutubePlayback(server);
    },
  },
  ADD_YOUTUBE_TRACK: {
    description: "Add a YouTube song to the room",
    handle: ({ ws, server, message }) => {
      const { room } = requireCanMutate(ws);
      if (
        message.type !== "ADD_YOUTUBE_TRACK" ||
        room.youtubeTracks.length >= 100 ||
        room.youtubeTracks.some((t) => t.id === message.track.id)
      )
        return;
      room.youtubeTracks.push(message.track);
      sendBroadcast({
        server,
        roomId: ws.data.roomId,
        message: { type: "ROOM_EVENT", event: { type: "YOUTUBE_QUEUE", tracks: room.youtubeTracks } },
      });
    },
  },
  [ClientActionEnum.enum.REORDER_AUDIO_SOURCES]: {
    handle: handleReorderAudioSources,
    description: "Reorder audio sources in the room queue",
  },
  [ClientActionEnum.enum.SET_METRONOME]: {
    handle: handleSetMetronome,
    description: "Toggle metronome on/off for all clients in the room",
  },
  [ClientActionEnum.enum.SET_LOW_PASS_FREQ]: {
    handle: handleSetLowPassFreq,
    description: "Set low-pass filter cutoff frequency for all clients",
  },
  [ClientActionEnum.enum.LIVENESS_PONG]: {
    handle: handleLivenessPong,
    description: "Liveness reply to a server LIVENESS_PING",
  },
};
