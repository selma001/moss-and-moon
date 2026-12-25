import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, CircleGeometry, Color, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, Vector3 } from "three";
import type { Creature } from "@/game/creatures/creature";
import { createSurface } from "@/game/creatures/habitat";
import { CREATURE_SPECIES_IDS } from "@/game/creatures/species";
import { visualTick } from "@/game/simulation/engine";
import type { Island } from "@/game/terrain/island";
import type { Layout } from "@/game/terrain/layout";
import { useConversationStore } from "@/store/conversation-store";
import { meetCreature, talkToCreature, useInteractionStore } from "@/store/interaction-store";
import { selectWorld, useWorldStore } from "@/store/world-store";
import { useSceneKit } from "../assets/scene-kit";
import { COATS, CREATURE_BUILDERS } from "../models/creatures";
import { animate, createMotion, keepApart, type Pose } from "./animation";
import { createSigns } from "./signs";

/** Models are built a little smaller than creatures appear. */
const SIZE = 1.18;
const HEAD = 0.56;
/** From further away than this, faces are too small to read and every second frame is enough. */
const FAR = 30;

/** Sends changed values to the graphics card. */
const upload = (...attributes: InstancedBufferAttribute[]) => attributes.forEach((attribute) => (attribute.needsUpdate = true));

/** A soft dark spot that keeps a creature on the ground, also where there are no real shadows. */
function createSpots(count: number) {
  const geometry = new CircleGeometry(0.24, 18).rotateX(-Math.PI / 2);
  // Dark in the middle and clear at the rim.
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) colors.set([0.09, 0.16, 0.13, i === 0 ? 0.62 : 0], i * 4);
  geometry.setAttribute("color", new BufferAttribute(colors, 4));
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Draws every creature: one call per species, one for the spots beneath them and one for
 * the marks above them. All movement happens here, outside of React. `residents` says who
 * exists; what they are doing is read from the world on every frame.
 */
export function Creatures({ residents, island, layout, castShadow, calm }: { residents: readonly Creature[]; island: Island; layout: Layout; castShadow: boolean; calm: boolean }) {
  const { moving: material, highlights, whereabouts, uniforms } = useSceneKit();
  const get = useThree((state) => state.get);

  const herd = useMemo(() => {
    const surface = createSurface(island, layout);
    const members = residents.map(({ id }) => ({ id, motion: createMotion(), at: new Vector3() }));
    const species = CREATURE_SPECIES_IDS.flatMap((name) => {
      const indices = residents.flatMap((creature, i) => (creature.species === name ? [i] : []));
      if (indices.length === 0) return [];
      const geometry = CREATURE_BUILDERS[name]();
      const [pose, extra, glint] = [
        new InstancedBufferAttribute(new Float32Array(indices.length * 4), 4),
        new InstancedBufferAttribute(new Float32Array(indices.length), 1),
        new InstancedBufferAttribute(new Float32Array(indices.length), 1),
      ];
      geometry.setAttribute("pose", pose);
      geometry.setAttribute("glow", extra);
      geometry.setAttribute("glint", glint);
      const mesh = new InstancedMesh(geometry, material, indices.length);
      // They roam the whole island, which is always in view.
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      const color = new Color();
      indices.forEach((_, slot) => mesh.setColorAt(slot, color.set(COATS[name][slot % COATS[name].length]!)));
      return [{ indices, mesh, pose, glow: extra, glint }];
    });
    return { surface, members, species, spots: createSpots(residents.length), signs: createSigns(residents.length), helper: new Object3D(), eye: new Vector3(), skipped: false };
  }, [residents, island, layout, material]);
  const live = useRef(herd);

  useLayoutEffect(() => {
    live.current = herd;
    herd.members.forEach(({ id, at }) => whereabouts.set(id, at));
    const detach = herd.species.flatMap(({ indices, glint }) =>
      indices.map((index, slot) =>
        highlights.attachSurface(herd.members[index]!.id, (level) => {
          glint.setX(slot, level);
          glint.needsUpdate = true;
        }),
      ),
    );
    return () => {
      detach.forEach((stop) => stop());
      herd.members.forEach(({ id }) => whereabouts.delete(id));
    };
  }, [herd, highlights, whereabouts]);
  useEffect(
    () => () => {
      [...herd.species.map(({ mesh }) => mesh), herd.spots].forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      });
      (herd.spots.material as MeshBasicMaterial).dispose();
      herd.signs.dispose();
    },
    [herd],
  );

  // Selecting a creature is how the player meets it.
  useEffect(
    () =>
      useInteractionStore.subscribe(({ selected }, before) => {
        if (!selected?.moves || selected === before.selected) return;
        const { x, z } = get().camera.position;
        meetCreature(selected.id, { x, z });
      }),
    [get],
  );
  // It listens for as long as words go back and forth.
  useEffect(
    () =>
      useConversationStore.subscribe(({ creature, lines, isOver }, before) => {
        if (creature === null || isOver || lines === before.lines) return;
        const { x, z } = get().camera.position;
        talkToCreature(creature, { x, z });
      }),
    [get],
  );

  useFrame(({ camera }, delta) => {
    const world = selectWorld(useWorldStore.getState());
    if (!world) return;
    const { surface, members, species, spots, signs, helper, eye } = live.current;
    // Drawing less often from afar. The simulation never notices: positions follow from the clock.
    live.current.skipped = eye.copy(camera.position).length() > FAR && !live.current.skipped;
    if (live.current.skipped) return;

    const tick = visualTick(world, Date.now());
    const { hovered } = useInteractionStore.getState();
    const frame = { tick, time: uniforms.time.value, delta: Math.min(delta, 0.1), calm, night: uniforms.night.value };
    const poses: (Pose | undefined)[] = members.map(({ id, motion }, i) => {
      const creature = world.creatures[i]?.id === id ? world.creatures[i] : world.creatures.find((other) => other.id === id);
      return creature && animate(motion, creature, i, { ...frame, isHovered: hovered?.id === id });
    });
    if (poses.every((pose) => pose !== undefined)) keepApart(members.map(({ motion }) => motion), poses, frame.delta);

    signs.begin();
    for (const { indices, mesh, pose: attribute, glow } of species) {
      indices.forEach((index, slot) => {
        const pose = poses[index];
        if (!pose) return;
        const ground = surface(pose.x, pose.z);
        members[index]!.at.set(pose.x, ground, pose.z);
        const width = SIZE / Math.sqrt(pose.stretch);
        helper.position.set(pose.x, ground + pose.lift * SIZE, pose.z);
        helper.rotation.set(pose.pitch, pose.heading, pose.roll, "YXZ");
        helper.scale.set(width, SIZE * pose.stretch, width);
        helper.updateMatrix();
        mesh.setMatrixAt(slot, helper.matrix);
        attribute.setXYZW(slot, pose.eyes, pose.swing, pose.crest, pose.arms);
        glow.setX(slot, pose.glow);

        // The spot lies along the slope, and fades as the creature leaves the ground.
        const [dx, dz] = [surface(pose.x + 0.12, pose.z) - surface(pose.x - 0.12, pose.z), surface(pose.x, pose.z + 0.12) - surface(pose.x, pose.z - 0.12)];
        helper.position.set(pose.x, ground + 0.03, pose.z);
        helper.rotation.set(Math.atan(dz / 0.24), 0, -Math.atan(dx / 0.24), "XYZ");
        helper.scale.setScalar(1 - Math.min(pose.lift, 0.4) * 0.9);
        helper.updateMatrix();
        spots.setMatrixAt(index, helper.matrix);
        const creature = world.creatures[index];
        if (creature) signs.add(creature, index, pose, ground + pose.lift * SIZE, HEAD * pose.stretch, frame.time, frame.night, calm);
      });
      upload(mesh.instanceMatrix, attribute, glow);
    }
    upload(spots.instanceMatrix);
    signs.end();
  });

  return (
    <>
      {herd.species.map(({ mesh }, i) => (
        <primitive key={i} object={mesh} castShadow={castShadow} dispose={null} />
      ))}
      <primitive object={herd.spots} dispose={null} />
      <mesh geometry={herd.signs.geometry} material={herd.signs.material} frustumCulled={false} renderOrder={3} dispose={null} />
    </>
  );
}
