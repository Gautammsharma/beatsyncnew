import { useYoutubeQueue } from "@/store/youtube";
import { controlYoutube } from "./room/YoutubePlayer";
import React from "react";
import { cn } from "@/lib/utils";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { AnimatePresence, motion } from "motion/react";
import LoadDefaultTracksButton from "./LoadDefaultTracksButton";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { restrictToVerticalAxis, restrictToWindowEdges } from "@dnd-kit/modifiers";
import { QueueSortableItem } from "./QueueSortableItem";

export const Queue = ({ className, ...rest }: React.ComponentProps<"div">) => {
  const youtubeTracks = useYoutubeQueue((state) => state.tracks);
  const currentVideo = useYoutubeQueue((state) => state.playback?.videoId);
  const audioSources = useGlobalStore((state) => state.audioSources);
  const isInitingSystem = useGlobalStore((state) => state.isInitingSystem);
  const broadcastReorder = useGlobalStore((state) => state.broadcastReorder);
  const canMutate = useCanMutate();
  // socket handled by child button component when needed

  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  function handleDragEnd(event: DragEndEvent): void {
    if (!canMutate) return;
    const { active, over } = event;
    if (!over) return;
    if (active.id !== over.id) {
      const oldIndex = audioSources.findIndex((src) => src.source.url === active.id);
      const newIndex = audioSources.findIndex((src) => src.source.url === over.id);
      const newAudioSources = arrayMove(audioSources, oldIndex, newIndex);

      const modified = newAudioSources.map((it) => ({ url: it.source.url }));
      broadcastReorder(modified);
    }
  }

  return (
    <div className={cn("", className)} {...rest}>
      {/* <h2 className="text-xl font-bold mb-2 select-none">Beatsync</h2> */}
      {!!youtubeTracks.length && (
        <section aria-label="YouTube queue" className="mb-3 space-y-1">
          {youtubeTracks.map((track) => (
            <button
              type="button"
              key={track.id}
              disabled={!canMutate}
              aria-label={"Play " + track.title + " for the room"}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-neutral-800 disabled:opacity-60",
                currentVideo === track.id && "bg-neutral-800 text-green-300"
              )}
              onClick={() => controlYoutube(track.id, "play")}
            >
              <span aria-hidden="true">▶</span>
              <span>
                {track.title}
                <span className="block text-sm text-neutral-400">{track.artist} · YouTube</span>
              </span>
            </button>
          ))}
        </section>
      )}
      <div className="space-y-1">
        {audioSources.length > 0 ? (
          canMutate ? (
            <DndContext
              sensors={sensors}
              onDragEnd={handleDragEnd}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
            >
              <SortableContext items={audioSources.map((src) => src.source.url)} strategy={verticalListSortingStrategy}>
                <AnimatePresence initial={true}>
                  {/* Ensure keys are stable and unique even if duplicates attempted */}
                  {audioSources.map((sourceState, index) => {
                    return (
                      <QueueSortableItem
                        key={sourceState.source.url}
                        id={sourceState.source.url}
                        sourceState={sourceState}
                        index={index}
                        canMutate={canMutate}
                      />
                    );
                  })}
                </AnimatePresence>
              </SortableContext>
            </DndContext>
          ) : (
            <AnimatePresence initial={true}>
              {/* Read-only view for non-admins */}
              {audioSources.map((sourceState, index) => {
                return (
                  <QueueSortableItem
                    key={sourceState.source.url}
                    id={sourceState.source.url}
                    sourceState={sourceState}
                    index={index}
                    canMutate={canMutate}
                  />
                );
              })}
            </AnimatePresence>
          )
        ) : youtubeTracks.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="w-full text-center text-neutral-300 select-none flex flex-col items-center justify-center gap-3"
          >
            {isInitingSystem ? (
              "Loading tracks..."
            ) : canMutate ? (
              <>
                <div className="text-sm text-neutral-400">No tracks yet</div>
                <LoadDefaultTracksButton />
              </>
            ) : (
              "No tracks available"
            )}
          </motion.div>
        ) : null}
      </div>
    </div>
  );
};
