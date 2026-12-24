import { useGLTF } from "@react-three/drei";
import { Component, type ReactNode, Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Color, InstancedBufferAttribute, type InstancedMesh, type Material, Mesh, Object3D } from "three";
import { type AssetId, ASSETS } from "@/game/assets/manifest";
import type { Placement } from "@/game/terrain/layout";
import { MATERIAL_NAMES, type MaterialName, type ModelPart } from "../models/model";
import { useSceneKit } from "./scene-kit";

interface AssetProps {
  id: AssetId;
  placements: readonly Placement[] | undefined;
  /** Colours multiplied over the model. Each copy gets its own mix of the two. */
  tints?: readonly [string, string];
  /** Small plants skip the shadow pass; their shadows would not be seen. */
  castShadow?: boolean;
}

const isShared = (name: string): name is MaterialName => (MATERIAL_NAMES as readonly string[]).includes(name);

/** Draws every copy of a model with one draw call per part. */
function Instances({ id, parts, placements, tints, castShadow = false }: Omit<AssetProps, "placements"> & { parts: ModelPart[]; placements: readonly Placement[] }) {
  const { materials } = useSceneKit();
  return parts.map(({ geometry, material }, i) => (
    <Part
      // An instanced mesh cannot grow, so a new count needs a new mesh.
      key={`${i}-${placements.length}`}
      id={id}
      geometry={geometry}
      material={typeof material === "string" ? materials[material] : material}
      placements={placements}
      tints={tints}
      castShadow={castShadow}
    />
  ));
}

interface PartProps {
  id: AssetId;
  geometry: ModelPart["geometry"];
  material: Material;
  placements: readonly Placement[];
  tints: AssetProps["tints"];
  castShadow: boolean;
}

function Part({ id, geometry, material, placements, tints, castShadow }: PartProps) {
  const ref = useRef<InstancedMesh>(null);
  const { highlights, trims } = useSceneKit();

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const pose = new Object3D();
    const put = (i: number, size: number) => {
      const { x, y, z, turn, scale } = placements[i]!;
      pose.position.set(x, y, z);
      pose.rotation.y = turn;
      pose.scale.setScalar(scale * size);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    };
    const color = new Color();
    const [from, to] = [new Color(tints?.[0] ?? "#ffffff"), new Color(tints?.[1] ?? "#ffffff")];
    // Taken at full size, so it still holds when a copy grows back.
    placements.forEach((_, i) => put(i, 1));
    mesh.computeBoundingSphere();
    placements.forEach(({ shade }, i) => {
      const size = trims.sizeOf(id, i);
      if (size !== 1) put(i, size);
      if (tints) mesh.setColorAt(i, color.copy(from).lerp(to, shade));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return trims.attach(id, (i, size) => {
      if (i >= placements.length) return;
      put(i, size);
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [id, placements, tints, trims]);

  // How brightly each copy glows, read by the shared materials.
  useLayoutEffect(() => {
    const glint = new InstancedBufferAttribute(new Float32Array(placements.length), 1);
    ref.current?.geometry.setAttribute("glint", glint);
    return highlights.attachCopies(id, glint);
  }, [highlights, id, geometry, placements.length]);

  // Geometry and material are shared, so React Three Fiber must not dispose of them.
  return <instancedMesh ref={ref} args={[geometry, material, placements.length]} castShadow={castShadow} receiveShadow dispose={null} />;
}

/** Flattens a GLB into parts, resolving material names to the shared materials. */
function LoadedModel({ url, ...rest }: { url: string } & Omit<Parameters<typeof Instances>[0], "parts">) {
  // Draco is off because its decoder would come from a third-party server. Meshopt is bundled.
  const { scene } = useGLTF(url, false, true);
  const parts = useMemo(() => {
    const found: ModelPart[] = [];
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const material = node.material as Material;
      found.push({
        geometry: node.geometry.clone().applyMatrix4(node.matrixWorld),
        material: isShared(material.name) ? material.name : material,
      });
    });
    if (found.length === 0) throw new Error(`${url} contains no meshes`);
    return found;
  }, [scene, url]);
  return <Instances parts={parts} {...rest} />;
}

/** Shows the stand-in when a model file is missing or broken, so one bad file never breaks the island. */
class ModelBoundary extends Component<{ url: string; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    console.warn(`Using the built-in model instead of ${this.props.url}: ${error.message}`);
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Places copies of any object in the asset manifest, whether it is a GLB or built in code. */
export function Asset({ id, placements, ...look }: AssetProps) {
  const { models } = useSceneKit();
  if (!placements?.length) return null;

  const url: string | null = ASSETS[id].url;
  const builtIn = <Instances id={id} parts={models.get(id)} placements={placements} {...look} />;
  if (!url) return builtIn;
  return (
    <ModelBoundary url={url} fallback={builtIn}>
      <Suspense fallback={builtIn}>
        <LoadedModel id={id} url={url} placements={placements} {...look} />
      </Suspense>
    </ModelBoundary>
  );
}
