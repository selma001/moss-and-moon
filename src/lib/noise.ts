import { createRng } from "./random";

export const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Smooth seeded 2D noise from -1 to 1, with features about one unit wide. */
export function createNoise(seed: number, stream: string): (x: number, z: number) => number {
  const salt = Math.floor(createRng(seed, stream).next() * 0x7fffffff);
  const corner = (x: number, z: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ salt;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483647.5 - 1;
  };
  return (x, z) => {
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const u = smoothstep(0, 1, x - x0);
    const v = smoothstep(0, 1, z - z0);
    return mix(
      mix(corner(x0, z0), corner(x0 + 1, z0), u),
      mix(corner(x0, z0 + 1), corner(x0 + 1, z0 + 1), u),
      v,
    );
  };
}
