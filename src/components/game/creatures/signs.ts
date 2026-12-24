import { CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, ShaderMaterial, SRGBColorSpace } from "three";
import type { Creature } from "@/game/creatures/creature";
import type { Activity } from "@/game/creatures/species";
import type { Pose } from "./animation";

/** Small painted marks that make a mood readable from afar. They share one texture, eight in a row. */
const MARKS = ["halo", "snore", "spark", "note", "drop", "heart", "surprise", "thought"] as const;
type Mark = (typeof MARKS)[number];

const PER_CREATURE = 4;
const TILE = 64;

const PAINT: Record<Mark, (c: CanvasRenderingContext2D) => void> = {
  halo(c) {
    const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 0.75], [0.25, 0.42], [0.55, 0.13], [1, 0]].forEach(([at, alpha]) => glow.addColorStop(at!, `rgba(255, 236, 196, ${alpha})`));
    c.fillStyle = glow;
    c.fillRect(0, 0, TILE, TILE);
  },
  snore(c) {
    c.strokeStyle = "#f8ecdd";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(20, 20);
    c.lineTo(44, 20);
    c.lineTo(20, 45);
    c.lineTo(45, 45);
    c.stroke();
  },
  spark(c) {
    c.fillStyle = "#fff0bd";
    c.beginPath();
    c.moveTo(32, 8);
    c.quadraticCurveTo(35, 29, 56, 32);
    c.quadraticCurveTo(35, 35, 32, 56);
    c.quadraticCurveTo(29, 35, 8, 32);
    c.quadraticCurveTo(29, 29, 32, 8);
    c.fill();
  },
  note(c) {
    c.fillStyle = c.strokeStyle = "#f8ecdd";
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(24, 45, 9, 7, -0.4, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(31, 44);
    c.lineTo(31, 14);
    c.quadraticCurveTo(36, 24, 46, 26);
    c.stroke();
  },
  drop(c) {
    c.fillStyle = "#c9eef6";
    c.beginPath();
    c.moveTo(32, 12);
    c.quadraticCurveTo(50, 36, 44, 46);
    c.quadraticCurveTo(32, 58, 20, 46);
    c.quadraticCurveTo(14, 36, 32, 12);
    c.fill();
  },
  heart(c) {
    c.fillStyle = "#f0a3a3";
    c.beginPath();
    c.moveTo(32, 52);
    c.bezierCurveTo(4, 32, 14, 10, 32, 23);
    c.bezierCurveTo(50, 10, 60, 32, 32, 52);
    c.fill();
  },
  surprise(c) {
    c.strokeStyle = "#ffe3a3";
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(32, 12);
    c.lineTo(32, 36);
    c.moveTo(32, 50);
    c.lineTo(32, 51);
    c.stroke();
  },
  thought(c) {
    c.fillStyle = "#f8ecdd";
    [14, 32, 50].forEach((x) => {
      c.beginPath();
      c.arc(x, 32, 5.5, 0, Math.PI * 2);
      c.fill();
    });
  },
};

function paintMarks(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * MARKS.length;
  canvas.height = TILE;
  const context = canvas.getContext("2d");
  if (context) {
    context.lineCap = context.lineJoin = "round";
    MARKS.forEach((mark, i) => {
      context.save();
      context.translate(i * TILE, 0);
      // A soft edge in the ink colour keeps pale marks readable on a pale sky.
      if (mark !== "halo") [context.shadowColor, context.shadowBlur] = ["rgba(59, 72, 74, 0.75)", 5];
      PAINT[mark](context);
      context.restore();
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const vertexShader = /* glsl */ `
  attribute vec4 place; // x, y, z, size
  attribute vec2 look; // mark, opacity
  varying vec3 vMark;
  void main() {
    vMark = vec3((position.x + 0.5 + look.x) / ${MARKS.length.toFixed(1)}, position.y + 0.5, look.y);
    vec4 view = viewMatrix * vec4(place.xyz, 1.0);
    view.xy += position.xy * place.w;
    gl_Position = projectionMatrix * view;
  }
`;
const fragmentShader = /* glsl */ `
  uniform sampler2D marks;
  varying vec3 vMark;
  void main() {
    vec4 color = texture2D(marks, vMark.xy);
    if (color.a * vMark.z < 0.01) discard;
    gl_FragColor = vec4(color.rgb, color.a * vMark.z);
    #include <colorspace_fragment>
  }
`;

interface Drift {
  mark: Mark;
  /** Seconds one mark lasts, how many there are, and how large. */
  lasts: number;
  count: number;
  size: number;
  /** Rising straight up, bursting out in an arc, or hanging in place. */
  way: "rise" | "burst" | "hang";
}

function driftOf({ species, activity }: Creature): Drift | undefined {
  const drifts: Partial<Record<Activity, Drift>> = {
    sleeping: { mark: "snore", lasts: 3.4, count: 2, size: 0.15, way: "rise" },
    noticing: { mark: "surprise", lasts: 2, count: 1, size: 0.24, way: "hang" },
    studying: { mark: "thought", lasts: 3, count: 1, size: 0.2, way: "hang" },
    splashing: { mark: "drop", lasts: 0.9, count: 3, size: 0.1, way: "burst" },
    bouncing: { mark: "note", lasts: 1.8, count: 2, size: 0.17, way: "rise" },
    tumbling: { mark: "note", lasts: 2, count: 1, size: 0.16, way: "rise" },
    dancing: { mark: "spark", lasts: 1.5, count: 3, size: 0.12, way: "burst" },
    glowing: { mark: "spark", lasts: 2.4, count: 3, size: 0.1, way: "rise" },
    greeting: { mark: species === "lumi" ? "spark" : "heart", lasts: 1.8, count: 2, size: 0.15, way: "rise" },
  };
  return drifts[activity];
}

/** Every mark above every creature, in one draw call. */
export function createSigns(count: number) {
  const [places, looks] = [new Float32Array(count * PER_CREATURE * 4), new Float32Array(count * PER_CREATURE * 2)];
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  const [place, look] = [new InstancedBufferAttribute(places, 4), new InstancedBufferAttribute(looks, 2)];
  geometry.setAttribute("place", place);
  geometry.setAttribute("look", look);
  geometry.instanceCount = 0;
  const texture = paintMarks();
  const material = new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, uniforms: { marks: { value: texture } } });

  let used = 0;
  const put = (mark: Mark, x: number, y: number, z: number, size: number, opacity: number) => {
    places.set([x, y, z, size], used * 4);
    looks.set([MARKS.indexOf(mark), opacity], used * 2);
    used++;
  };

  return {
    geometry,
    material,
    begin() {
      used = 0;
    },
    /** Adds the marks of one creature. `height` is the top of its head. */
    add(creature: Creature, index: number, pose: Pose, y: number, height: number, time: number, night: number, calm: boolean) {
      if (creature.species === "lumi") put("halo", pose.x, y + height * 0.5, pose.z, 0.9 + pose.glow * 0.8, Math.min(pose.glow, 1.2) * (0.14 + 0.72 * night));
      const drift = driftOf(creature);
      if (!drift || calm) return;
      const { mark, lasts, count: shown, size, way } = drift;
      for (let i = 0; i < shown; i++) {
        const run = time / lasts + i / shown + index * 0.37;
        const t = run % 1;
        // Each new mark leaves in another direction.
        const angle = (Math.floor(run) * 2.4 + i * 2.1 + index) % (Math.PI * 2);
        const fade = Math.min(t * 6, 1) * Math.min((1 - t) * 3, 1);
        if (way === "hang") put(mark, pose.x, y + height + 0.14 + Math.sin(time * 4) * 0.012, pose.z, size, 0.95);
        else if (way === "rise") put(mark, pose.x + Math.sin(t * 5 + angle) * 0.07 + 0.06, y + height + t * 0.34, pose.z, size * (0.6 + 0.4 * t), fade);
        else put(mark, pose.x + Math.cos(angle) * (0.14 + t * 0.24), y + height * 0.35 + Math.sin(t * Math.PI) * 0.34, pose.z + Math.sin(angle) * (0.14 + t * 0.24), size, fade);
      }
    },
    end() {
      geometry.instanceCount = used;
      place.needsUpdate = look.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
