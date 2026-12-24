// Writes public/models/lantern.glb. Run with: npm run models:build
// It doubles as the reference for the GLB conventions in ARCHITECTURE.md.
import { mkdir, writeFile } from "node:fs/promises";
import { BufferAttribute, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The exporter expects the browser's FileReader.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

function tinted(geometry, hex, { at = [0, 0, 0], turn = [0, 0, 0], flat = false } = {}) {
  const shape = geometry.toNonIndexed().rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);
  shape.deleteAttribute("uv");
  if (flat) shape.computeVertexNormals();
  const color = new Color(hex);
  const count = shape.getAttribute("position").count;
  shape.setAttribute("color", new BufferAttribute(new Float32Array(count * 3).map((_, i) => color.toArray()[i % 3]), 3));
  return shape;
}

const lathe = (points, sides) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides);
const bars = Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * Math.PI * 2;
  return tinted(new CylinderGeometry(0.008, 0.008, 0.2, 5), "#557d6e", { at: [Math.cos(angle) * 0.082, 0.845, Math.sin(angle) * 0.082] });
});

const frame = mergeGeometries([
  tinted(lathe([[0.075, -0.1], [0.07, 0], [0.04, 0.05], [0.032, 0.3], [0.04, 0.33], [0.028, 0.36], [0.026, 0.68], [0.05, 0.72]], 8), "#8b654f", { flat: true }),
  tinted(lathe([[0.001, 0.72], [0.09, 0.725], [0.1, 0.745], [0.085, 0.755]], 12), "#6f9a89"),
  tinted(lathe([[0.125, 0.935], [0.118, 0.955], [0.07, 0.985], [0.035, 1.03], [0.001, 1.045]], 6), "#6f9a89", { flat: true }),
  tinted(new TorusGeometry(0.028, 0.007, 5, 12), "#557d6e", { at: [0, 1.065, 0] }),
  tinted(new SphereGeometry(0.075, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), "#a5c587", { at: [0.05, -0.02, 0.04] }),
  ...bars,
]);
const flame = tinted(lathe([[0.001, 0.755], [0.05, 0.775], [0.066, 0.83], [0.05, 0.89], [0.001, 0.93]], 9), "#f7d08a");

// Material names tell the game which shared material to use.
const material = (name) => new MeshStandardMaterial({ name, vertexColors: true, roughness: 1 });
const lantern = new Group();
lantern.name = "lantern";
lantern.add(new Mesh(frame, material("solid")), new Mesh(flame, material("window")));

const glb = await new GLTFExporter().parseAsync(lantern, { binary: true });
await mkdir("public/models", { recursive: true });
await writeFile("public/models/lantern.glb", Buffer.from(glb));
console.log(`public/models/lantern.glb: ${(glb.byteLength / 1024).toFixed(1)} KB`);
