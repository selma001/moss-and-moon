"use client";

import dynamic from "next/dynamic";
import { Veil } from "@/components/overlays/veil";

/** Three.js and the game load only on this route, after the page itself. */
const Game = dynamic(() => import("./game").then((module) => module.Game), {
  ssr: false,
  loading: () => <Veil />,
});

export function GameLoader() {
  return <Game />;
}
