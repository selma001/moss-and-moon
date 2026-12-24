import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Color, InstancedBufferAttribute, type InstancedMesh, Object3D } from "three";
import { type Plant, plantForm } from "@/game/plants/plants";
import { SPECIES_IDS, type SpeciesId } from "@/game/plants/species";
import type { Island } from "@/game/terrain/island";
import { clamp } from "@/lib/noise";
import { createRng } from "@/lib/random";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { useSceneKit } from "../assets/scene-kit";
import { PLANT_BUILDERS } from "../models/plants";

const HEALTHY = new Color("#ffffff");
/** Multiplied over the colours of a wilted plant. */
const WILTED = new Color("#d9c08a");
const color = new Color();

/** All plants of one species, at any stage, in one draw call. */
function SpeciesBed({ species, plants, island }: { species: SpeciesId; plants: readonly Plant[]; island: Island }) {
  const ref = useRef<InstancedMesh>(null);
  const { growing, highlights } = useSceneKit();
  const geometry = useMemo(() => PLANT_BUILDERS[species](), [species]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const growth = useRef<InstancedBufferAttribute>(null);
  const shown = useRef<readonly Plant[]>(null);

  // Where each plant stands. It never changes while the plant lives.
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const pose = new Object3D();
    const glint = new InstancedBufferAttribute(new Float32Array(plants.length), 1);
    growth.current = new InstancedBufferAttribute(new Float32Array(plants.length * 4), 4);
    geometry.setAttribute("glint", glint);
    geometry.setAttribute("growth", growth.current);
    shown.current = null;

    const detach = plants.map(({ id, x, z }, i) => {
      const rng = createRng(0, `look-${id}`);
      pose.position.set(x, island.heightAt(x, z), z);
      pose.rotation.y = rng.range(-0.6, 0.6);
      pose.scale.setScalar(rng.range(1.12, 1.32));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      return highlights.attachSurface(id, (level) => {
        glint.setX(i, level);
        glint.needsUpdate = true;
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => detach.forEach((stop) => stop());
  }, [plants, island, geometry, highlights]);

  // How far each has grown. The simulation replaces the list only when plants change.
  useFrame(() => {
    const living = selectWorld(useWorldStore.getState())?.plants;
    const [mesh, sizes] = [ref.current, growth.current];
    if (!living || !mesh || !sizes || living === shown.current) return;
    shown.current = living;
    plants.forEach(({ id }, i) => {
      const plant = living.find((candidate) => candidate.id === id);
      if (!plant) return;
      const { seedling, foliage, bud, bloom } = plantForm(plant);
      sizes.setXYZW(i, seedling, foliage, bud, bloom);
      mesh.setColorAt(i, color.copy(WILTED).lerp(HEALTHY, clamp((plant.health - 0.4) / 0.45)));
    });
    sizes.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return <instancedMesh key={plants.length} ref={ref} args={[geometry, growing, plants.length]} receiveShadow dispose={null} />;
}

/** The plants of the simulation. `plants` says which exist and where; how they look is read from the world while drawing. */
export function GrowingPlants({ plants, island }: { plants: readonly Plant[]; island: Island }) {
  const beds = useMemo(
    () => SPECIES_IDS.map((species) => ({ species, plants: plants.filter((plant) => plant.species === species) })).filter((bed) => bed.plants.length > 0),
    [plants],
  );
  return beds.map((bed) => <SpeciesBed key={bed.species} {...bed} island={island} />);
}
