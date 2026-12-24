import Link from "next/link";
import { MossBank } from "@/components/menus/moss-bank";

export default function TitleScreen() {
  return (
    <main className="relative flex h-dvh min-h-120 justify-center overflow-hidden bg-forest">
      <div className="absolute bottom-[28vh] flex aspect-square w-[min(84vw,64vh)] flex-col items-center justify-center rounded-full bg-sunlight pb-[8%] text-center shadow-[0_0_120px_10px_rgb(244_217_166/0.28)]">
        <h1 className="font-display text-[clamp(2.75rem,min(13vw,10vh),6.5rem)] leading-[0.92] font-bold tracking-tight">
          Moss <span className="font-normal text-moss">&</span>
          <br />
          Moon
        </h1>
        <p className="mt-4 max-w-[26ch] text-base text-balance leading-snug text-forest-soft sm:text-lg">
          A small floating island that keeps growing while you are away.
        </p>
      </div>
      <MossBank className="absolute inset-x-0 bottom-0 h-[42vh] w-full overflow-visible" />
      <Link
        href="/game"
        className="absolute bottom-[9vh] rounded-full bg-parchment px-8 py-3.5 font-display text-xl font-bold shadow-soft transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
      >
        Visit your island
      </Link>
    </main>
  );
}
