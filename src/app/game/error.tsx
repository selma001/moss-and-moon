"use client";

import { useEffect } from "react";
import { MessageScreen } from "@/components/overlays/message-screen";

export default function GameError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);

  return (
    <MessageScreen title="The island slipped into the mist">
      <p>Something went wrong while drawing the world. Your last save has not been touched.</p>
      <button type="button" onClick={reset} className="mt-6 rounded-full bg-moss px-6 py-2.5 font-bold text-white">
        Try again
      </button>
    </MessageScreen>
  );
}
