import { BoxGeometry, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D, type Raycaster, Sphere, Vector3 } from "three";
import { isBehindGround, type PickShape, type WorldObject } from "@/game/interaction/objects";
import type { Island } from "@/game/terrain/island";

/**
 * Finds the object under a ray. It tests simple stand-in shapes that are never
 * drawn: the real models have hundreds of thousands of triangles.
 */
export function createPickScene(island: Island, objects: readonly WorldObject[]) {
  const material = new MeshBasicMaterial();
  const pose = new Object3D();
  const bases = new Map(objects.flatMap(({ id, base }) => (base ? [[id, base] as const] : [])));
  const moving = new Set(objects.flatMap(({ id, moves }) => (moves ? [id] : [])));
  /** Places a stand-in, scaled about the foot of its object. */
  const put = (mesh: InstancedMesh, i: number, id: string, { center, half, turn }: PickShape, size = 1) => {
    const [bx, by, bz] = bases.get(id) ?? center;
    pose.position.set(bx + (center[0] - bx) * size, by + (center[1] - by) * size, bz + (center[2] - bz) * size);
    pose.rotation.y = turn;
    pose.scale.set(half[0] * size, half[1] * size, half[2] * size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  };
  const layers = (["ball", "box"] as const).map((form) => {
    const entries = objects.flatMap(({ id, shapes }) => shapes.filter((shape) => shape.form === form).map((shape) => ({ id, shape })));
    const geometry = form === "ball" ? new IcosahedronGeometry(1, 2) : new BoxGeometry(2, 2, 2);
    const mesh = new InstancedMesh(geometry, material, entries.length);
    entries.forEach(({ id, shape }, i) => put(mesh, i, id, shape));
    // Taken at full size, so it still holds when something is resized.
    mesh.computeBoundingSphere();
    // Things that walk may end up anywhere on the island.
    if (entries.some(({ id }) => moving.has(id))) mesh.boundingSphere = new Sphere(new Vector3(), 20);
    return { mesh, entries, ids: entries.map(({ id }) => id) };
  });
  const meshes = layers.map(({ mesh }) => mesh);

  return {
    pick(raycaster: Raycaster): string | null {
      const { origin } = raycaster.ray;
      for (const { object, instanceId, point } of raycaster.intersectObjects(meshes, false)) {
        if (instanceId === undefined || isBehindGround(island, [origin.x, origin.y, origin.z], [point.x, point.y, point.z])) continue;
        return layers.find(({ mesh }) => mesh === object)?.ids[instanceId] ?? null;
      }
      return null;
    },
    /** Moves the stand-ins of something that walks. */
    move(objectId: string, { x, y, z }: { x: number; y: number; z: number }) {
      for (const { mesh, entries } of layers) {
        entries.forEach(({ id, shape }, i) => {
          if (id === objectId) put(mesh, i, id, { ...shape, center: [shape.center[0] + x, shape.center[1] + y, shape.center[2] + z] }, 1);
        });
      }
    },
    /** Resizes the stand-ins of something that grows. `size` is a share of its full size. */
    resize(objectId: string, size: number) {
      for (const { mesh, entries } of layers) {
        entries.forEach(({ id, shape }, i) => {
          if (id === objectId) put(mesh, i, id, shape, size);
        });
      }
    },
    dispose() {
      material.dispose();
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      });
    },
  };
}
