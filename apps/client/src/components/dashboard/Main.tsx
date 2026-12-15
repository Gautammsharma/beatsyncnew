import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { Queue } from "../Queue";
import { InlineSearch } from "./InlineSearch";

export const Main = () => {
  return (
    <motion.div
      className={cn(
        "w-full lg:flex-1 overflow-y-auto rounded-2xl bg-gradient-to-b from-[#123b31] via-[#111b18] to-[#101110] h-full",
        "scrollbar-thin scrollbar-thumb-rounded-md scrollbar-thumb-muted-foreground/10 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/20"
      )}
    >
      <motion.div className="p-4 sm:p-6">
        <h1 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">Room music</h1>
        <div className="mb-6">
          <InlineSearch />
        </div>
        <section className="mb-8 rounded-2xl bg-black/25 p-3 sm:p-4">
          <h2 className="mb-2 text-lg font-semibold">Room queue</h2>
          <Queue />
        </section>
      </motion.div>
    </motion.div>
  );
};
