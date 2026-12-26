"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { guessTier, readDeviceHints } from "@/game/quality/quality";
import { Hud } from "@/components/overlays/hud";
import { MessageScreen } from "@/components/overlays/message-screen";
import { Veil } from "@/components/overlays/veil";
import { useSettingsStore } from "@/store/settings-store";
import { useWorldStore } from "@/store/world-store";
import { goHome, visitMoonrest } from "./scene/camera-moves";
import type { CameraRig } from "./scene/camera-rig";
import { useCalmMotion } from "./use-calm-motion";
import { useGameSession } from "./use-game-session";
import { WorldCanvas } from "./world-canvas";

export function Game() {
  const startOver = useGameSession();
  const [hints] = useState(readDeviceHints);
  const [drawn, setDrawn] = useState(false);
  const calm = useCalmMotion();
  const rigRef = useRef<CameraRig>(null);
  const resetView = useCallback(() => {
    if (rigRef.current) goHome(rigRef.current, window.innerWidth / window.innerHeight, !calm);
  }, [calm]);
  const seeMoonrest = useCallback(() => {
    if (rigRef.current) visitMoonrest(rigRef.current, window.innerWidth / window.innerHeight, !calm);
  }, [calm]);
  const session = useWorldStore((state) => state.session.phase);

  useEffect(() => {
    if (hints) useSettingsStore.getState().setAutoTier(guessTier(hints));
  }, [hints]);

  if (!hints) {
    return (
      <MessageScreen title="This browser can’t draw the island">
        <p>Moss & Moon needs WebGL 2. Turn on hardware acceleration in your browser settings, or try another browser.</p>
      </MessageScreen>
    );
  }

  if (session === "blocked") {
    return (
      <MessageScreen title="Your island is from a newer version">
        <p>It was saved by a later version of Moss & Moon. Reload the page to update. Your save has not been changed.</p>
      </MessageScreen>
    );
  }

  return (
    <main className="relative h-dvh overflow-hidden bg-forest" data-world={drawn ? "drawn" : "pending"}>
      {session === "ready" && (
        <>
          <WorldCanvas rigRef={rigRef} onDrawn={() => setDrawn(true)} />
          <Hud onStartOver={startOver} onResetView={resetView} onVisitMoonrest={seeMoonrest} />
        </>
      )}
      <Veil lifted={drawn} />
    </main>
  );
}
