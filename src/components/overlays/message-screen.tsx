import Link from "next/link";
import type { ReactNode } from "react";

export function MessageScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid h-dvh place-items-center bg-forest p-6">
      <div className="max-w-md rounded-[2rem] bg-parchment p-8 shadow-soft">
        <h1 className="font-display text-3xl font-bold text-balance">{title}</h1>
        <div className="mt-3 leading-relaxed text-forest-soft">{children}</div>
        <Link href="/" className="mt-6 inline-block font-bold underline underline-offset-4">
          Back to the title screen
        </Link>
      </div>
    </main>
  );
}
