import { useCallback, useEffect, useRef } from "react";
import { createSaveRepository } from "@/game/save/repository";
import { createGameSession, type GameSession } from "@/game/session/game-session";
import { onDiscovery, onMeeting } from "@/store/interaction-store";
import { useWorldStore } from "@/store/world-store";

const repository = createSaveRepository();

/** Ties a game session to the lifetime of the game screen. */
export function useGameSession() {
  const sessionRef = useRef<GameSession>(undefined);

  useEffect(() => {
    const session = createGameSession({
      repository,
      output: {
        setSession: (view) => useWorldStore.setState({ session: view }),
        setPersistence: (persistence) => useWorldStore.setState({ persistence }),
      },
    });
    sessionRef.current = session;
    void session.start();
    const stopRecording = onDiscovery((objectId) => session.discover(objectId));
    const stopMeeting = onMeeting((creatureId, viewer) => session.meet(creatureId, viewer));

    // Timers and unload handlers are unreliable in background tabs, so save on the way out.
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") void session.flush();
    };
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", saveWhenHidden);
      stopRecording();
      stopMeeting();
      void session.dispose();
    };
  }, []);

  return useCallback(() => sessionRef.current?.startOver() ?? Promise.resolve(), []);
}
