import { BoxGeometry, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D, type Raycaster } from "three";
import { isBehindGround, type PickShape, type WorldObject } from "@/game/interaction/objects";
import type { Island } from "@/game/terrain/island";

/**
 * Finds the object under a ray. It tests simple stand-in shapes that are never
 * drawn: the real models have hundreds of thousands of triangles.
 */
export function createPickScene(island: Island, objects: readonly WorldObject[]) {
  const material = new MeshBasicMaterial();
  const pose = new Object3D();
  const layers = (["ball", "box"] as const).map((form) => {
    const entries = objects.flatMap(({ id, shapes }) => shapes.filter((shape) => shape.form === form).map((shape) => ({ id, shape })));
    const geometry = form === "ball" ? new IcosahedronGeometry(1, 2) : new BoxGeometry(2, 2, 2);
    const mesh = new InstancedMesh(geometry, material, entries.length);
    entries.forEach(({ shape }: { shape: PickShape }, i) => {
      pose.position.set(...shape.center);
      pose.rotation.y = shape.turn;
      pose.scale.set(...shape.half);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    mesh.computeBoundingSphere();
    return { mesh, ids: entries.map(({ id }) => id) };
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
    dispose() {
      material.dispose();
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      });
    },
  };
}
