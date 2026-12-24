import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { PointLight } from "three";
import type { QualityProfile } from "@/game/quality/quality";
import { createIslandObjects } from "@/game/interaction/objects";
import { createIsland, PLACES } from "@/game/terrain/island";
import { createLayout, scatterGrass } from "@/game/terrain/layout";
import { Asset } from "../assets/asset";
import { useSceneKit } from "../assets/scene-kit";
import { Picker } from "../interaction/picker";
import { SelectionLight } from "../interaction/selection-light";
import { currentSky } from "./current-sky";
import { Drifting } from "./drifting";
import { Sprout } from "./sprout";
import { Terrain } from "./terrain";
import { Water } from "./water";

const GRASS_TINTS = ["#84ad82", "#bcd4a4"] as const;
const FERN_TINTS = ["#d9e6cf", "#ffffff"] as const;
const LEAF_TINTS = ["#e4ecd8", "#fff8e6"] as const;
const STONE_TINTS = ["#e6dfe6", "#fff8f0"] as const;

/** Advances the shared clock, wind and night glow for every material at once. */
function Pulse({ calm }: { calm: boolean }) {
  const { uniforms } = useSceneKit();
  const live = useRef(uniforms);
  useFrame((_, delta) => {
    // Long pauses, such as a hidden tab, must not make everything jump.
    if (!calm) live.current.time.value += Math.min(delta, 0.1);
    live.current.night.value = currentSky()?.night ?? 0;
  });
  return null;
}

/** Warm light at the cottage door and a cool glow under the blossom tree, after dark. */
function NightLights({ door, tree }: { door: [number, number, number]; tree: [number, number, number] }) {
  const warm = useRef<PointLight>(null);
  const cool = useRef<PointLight>(null);
  useFrame(() => {
    const night = currentSky()?.night ?? 0;
    if (warm.current) warm.current.intensity = night * 5;
    if (cool.current) cool.current.intensity = night * 2.6;
  });
  return (
    <>
      <pointLight ref={warm} position={door} color="#ffc98a" distance={5} decay={1.6} intensity={0} />
      <pointLight ref={cool} position={tree} color="#dcb8f2" distance={5} decay={1.6} intensity={0} />
    </>
  );
}

export function IslandScene({ seed, profile, calm }: { seed: number; profile: QualityProfile; calm: boolean }) {
  const island = useMemo(() => createIsland(seed), [seed]);
  const layout = useMemo(() => createLayout(island, seed), [island, seed]);
  const { placements: at, occluders } = layout;
  const objects = useMemo(() => createIslandObjects(island, layout), [island, layout]);
  const grass = useMemo(() => scatterGrass(island, seed, profile.grassTufts), [island, seed, profile.grassTufts]);
  const { cottage, blossomTree, sprout } = PLACES;

  return (
    <>
      <Pulse calm={calm} />
      <Terrain island={island} occluders={occluders} seed={seed} />
      <Water island={island} />

      <Asset id="cottage" placements={at.cottage} castShadow />
      <Asset id="garden" placements={at.garden} castShadow />
      <Asset id="bridge" placements={at.bridge} castShadow />
      <Asset id="lantern" placements={at.lantern} castShadow />

      <Asset id="blossom-tree" placements={at["blossom-tree"]} castShadow />
      <Asset id="round-tree" placements={at["round-tree"]} tints={LEAF_TINTS} castShadow />
      <Asset id="conifer" placements={at.conifer} tints={LEAF_TINTS} castShadow />
      <Asset id="birch" placements={at.birch} tints={LEAF_TINTS} castShadow />
      <Asset id="bush" placements={at.bush} tints={LEAF_TINTS} castShadow />
      <Asset id="rock" placements={at.rock} tints={STONE_TINTS} castShadow />

      <Asset id="grass" placements={grass} tints={GRASS_TINTS} />
      <Asset id="fern" placements={at.fern} tints={FERN_TINTS} />
      <Asset id="daisy" placements={at.daisy} />
      <Asset id="tulip" placements={at.tulip} />
      <Asset id="lavender" placements={at.lavender} />
      <Asset id="bluebell" placements={at.bluebell} />
      <Asset id="toadstool" placements={at.toadstool} castShadow />
      <Asset id="glowcap" placements={at.glowcap} />
      <Asset id="moss-mound" placements={at["moss-mound"]} tints={LEAF_TINTS} />
      <Asset id="pebble" placements={at.pebble} tints={STONE_TINTS} />
      <Asset id="stepping-stone" placements={at["stepping-stone"]} tints={STONE_TINTS} />
      <Asset id="reeds" placements={at.reeds} />
      <Asset id="lily-pad" placements={at["lily-pad"]} />
      <Asset id="water-lily" placements={at["water-lily"]} />
      <Asset id="vine" placements={at.vine} tints={LEAF_TINTS} />

      <group position={[sprout.x, island.heightAt(sprout.x, sprout.z), sprout.z]} scale={0.55}>
        <Sprout calm={calm} />
      </group>
      <NightLights
        door={[cottage.x + 0.35, island.heightAt(cottage.x, cottage.z) + 1.1, cottage.z + 1.95]}
        tree={[blossomTree.x - 0.2, island.heightAt(blossomTree.x, blossomTree.z) + 0.9, blossomTree.z + 1.2]}
      />
      <SelectionLight island={island} calm={calm} />
      <Picker island={island} objects={objects} calm={calm} />
      <Drifting island={island} petals={profile.petals} motes={profile.motes} calm={calm} />
    </>
  );
}
