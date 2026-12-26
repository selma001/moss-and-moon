import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils, type PointLight } from "three";
import type { QualityProfile } from "@/game/quality/quality";
import type { Creature } from "@/game/creatures/creature";
import { createCreatureObjects } from "@/game/interaction/creatures";
import { createDecorationObjects } from "@/game/interaction/decorations";
import { createIslandObjects, createPlantObjects } from "@/game/interaction/objects";
import type { Decoration } from "@/game/placement/decorations";
import { createIsland, PLACES } from "@/game/terrain/island";
import { isBridgeOpen } from "@/game/terrain/moonrest";
import type { Plant } from "@/game/plants/plants";
import { createLayout, scatterGrass } from "@/game/terrain/layout";
import { Asset } from "../assets/asset";
import { useSceneKit } from "../assets/scene-kit";
import { Creatures } from "../creatures/creatures";
import { Picker } from "../interaction/picker";
import { PlacementGhost } from "../interaction/placement-ghost";
import { SelectionLight } from "../interaction/selection-light";
import { currentConditions, currentSky } from "./current-sky";
import { Decorations } from "./decorations";
import { Drifting } from "./drifting";
import { GrowingPlants } from "./growing-plants";
import { Rain } from "./rain";
import { hasReward, NEW_JOURNAL } from "@/game/discovery/milestones";
import { interaction } from "@/store/interaction-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { Fireflies } from "./fireflies";
import { Sparks } from "./sparks";
import { StoneWay } from "./stone-way";
import { Terrain } from "./terrain";
import { Upkeep } from "./upkeep";
import { Water } from "./water";

const GRASS_TINTS = ["#84ad82", "#bcd4a4"] as const;
const FERN_TINTS = ["#d9e6cf", "#ffffff"] as const;
const LEAF_TINTS = ["#e4ecd8", "#fff8e6"] as const;
const STONE_TINTS = ["#e6dfe6", "#fff8f0"] as const;

/** Seconds for wet ground to dry, more or less. */
const DRYING = 25;

/** Advances the shared clock, wind, weather and night glow for every material at once. */
function Pulse({ calm }: { calm: boolean }) {
  const { uniforms } = useSceneKit();
  const live = useRef(uniforms);
  const first = useRef(true);
  useFrame((_, delta) => {
    const { time, breeze, wind, rain, wet, leaves, night } = live.current;
    const now = currentConditions();
    if (!now) return;
    wind.value = now.weather.wind;
    // Falling streaks cannot stand still, so calm motion shows rain through light and wet ground only.
    rain.value = calm ? 0 : now.weather.rain;
    // Long pauses, such as a hidden tab, must not make everything jump.
    const step = Math.min(delta, 0.1);
    if (!calm) {
      time.value += step;
      breeze.value += step * (0.6 + 0.4 * wind.value);
    }
    const soaked = now.weather.rain;
    wet.value = first.current || soaked > wet.value ? soaked : MathUtils.damp(wet.value, soaked, 3 / DRYING, step);
    first.current = false;
    leaves.value.setRGB(now.season.leafRed, now.season.leafGreen, now.season.leafBlue);
    night.value = currentSky()?.night ?? 0;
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

export function IslandScene({ seed, plants, creatures, decorations, profile, calm }: { seed: number; plants: readonly Plant[]; creatures: readonly Creature[]; decorations: readonly Decoration[]; profile: QualityProfile; calm: boolean }) {
  const hasFireflies = useWorldStore((state) => hasReward(selectWorld(state)?.journal ?? NEW_JOURNAL, "fireflies"));
  const isOpen = useWorldStore((state) => isBridgeOpen(selectWorld(state)?.discoveries ?? []));
  const island = useMemo(() => createIsland(seed), [seed]);
  const layout = useMemo(() => createLayout(island, seed), [island, seed]);
  const { placements: at, occluders } = layout;
  const standing = useMemo(() => createIslandObjects(island, layout), [island, layout]);
  const objects = useMemo(
    () => [...standing.filter(({ isOnMoonrest }) => isOpen || !isOnMoonrest), ...createPlantObjects(island, plants), ...createCreatureObjects(creatures), ...createDecorationObjects(island, decorations)],
    [standing, isOpen, island, plants, creatures, decorations],
  );
  // The next island has a cottage too, but it is not the one that was selected.
  useEffect(() => () => interaction.select(null), [island]);
  const grass = useMemo(() => scatterGrass(island, seed, profile.grassTufts, plants), [island, seed, profile.grassTufts, plants]);
  const { cottage, blossomTree } = PLACES;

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

      <Asset id="waystone" placements={at.waystone} castShadow />
      <Asset id="silver-willow" placements={at["silver-willow"]} castShadow />
      <Asset id="moonstones" placements={at.moonstones} castShadow />
      <StoneWay island={island} isOpen={isOpen} calm={calm} />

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

      <GrowingPlants plants={plants} island={island} />
      <Creatures residents={creatures} island={island} layout={layout} castShadow={profile.shadowMapSize !== false} calm={calm} />
      <Decorations decorations={decorations} island={island} />
      <Upkeep objects={standing} placements={at} grass={grass} decorations={decorations} calm={calm} />
      <Rain key={`rain-${profile.raindrops}`} count={profile.raindrops} />
      <NightLights
        door={[cottage.x + 0.35, island.heightAt(cottage.x, cottage.z) + 1.1, cottage.z + 1.95]}
        tree={[blossomTree.x - 0.2, island.heightAt(blossomTree.x, blossomTree.z) + 0.9, blossomTree.z + 1.2]}
      />
      <SelectionLight island={island} calm={calm} />
      <PlacementGhost island={island} calm={calm} />
      {hasFireflies && decorations.length > 0 && <Fireflies island={island} decorations={decorations} />}
      <Sparks island={island} calm={calm} />
      <Picker island={island} objects={objects} calm={calm} />
      <Drifting island={island} petals={profile.petals} motes={profile.motes} calm={calm} />
    </>
  );
}
