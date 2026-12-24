import { createContext, type ReactNode, useContext, useEffect, useMemo } from "react";
import { createModelLibrary, type ModelLibrary } from "../models/library";
import { createMaterialKit, type MaterialKit } from "./materials";

interface SceneKit extends MaterialKit {
  models: ModelLibrary;
}

const SceneKitContext = createContext<SceneKit | undefined>(undefined);

/** Owns every shared geometry and material, and frees them when the world closes. */
export function SceneKitProvider({ children }: { children: ReactNode }) {
  const kit = useMemo<SceneKit>(() => ({ ...createMaterialKit(), models: createModelLibrary() }), []);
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
