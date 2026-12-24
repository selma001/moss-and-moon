import { createContext, type ReactNode, useContext, useEffect, useMemo } from "react";
import type { Vector3 } from "three";
import { createHighlights, type Highlights } from "../interaction/highlights";
import { createModelLibrary, type ModelLibrary } from "../models/library";
import { createMaterialKit, type MaterialKit } from "./materials";
import { createTrims, type Trims } from "./trims";

interface SceneKit extends MaterialKit {
  models: ModelLibrary;
  highlights: Highlights;
  trims: Trims;
  /** Where things that move are on this frame, by object id. Whoever draws them keeps it up to date. */
  whereabouts: Map<string, Vector3>;
}

const SceneKitContext = createContext<SceneKit | undefined>(undefined);

/** Owns every shared geometry and material, and frees them when the world closes. */
export function SceneKitProvider({ children }: { children: ReactNode }) {
  const kit = useMemo<SceneKit>(() => ({ ...createMaterialKit(), models: createModelLibrary(), highlights: createHighlights(), trims: createTrims(), whereabouts: new Map() }), []);
  useEffect(
    () => () => {
      kit.models.dispose();
      kit.dispose();
    },
    [kit],
  );
  return <SceneKitContext value={kit}>{children}</SceneKitContext>;
}

export function useSceneKit(): SceneKit {
  const kit = useContext(SceneKitContext);
  if (!kit) throw new Error("useSceneKit must be used inside SceneKitProvider");
  return kit;
}
