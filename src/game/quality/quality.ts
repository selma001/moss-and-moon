export const QUALITY_TIERS = ["low", "medium", "high"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];
export type QualitySetting = QualityTier | "auto";

export interface QualityProfile {
  maxPixelRatio: number;
  shadowMapSize: number | false;
  grassTufts: number;
  petals: number;
  motes: number;
  raindrops: number;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfile> = {
  low: { maxPixelRatio: 1, shadowMapSize: false, grassTufts: 1100, petals: 8, motes: 24, raindrops: 260 },
  medium: { maxPixelRatio: 1.5, shadowMapSize: 1024, grassTufts: 2800, petals: 18, motes: 45, raindrops: 480 },
  high: { maxPixelRatio: 2, shadowMapSize: 2048, grassTufts: 5000, petals: 30, motes: 70, raindrops: 750 },
};

export interface DeviceHints {
  /** Unmasked WebGL renderer name, when the browser exposes it. */
  renderer: string;
  cores: number;
  isTouch: boolean;
}

/** A starting guess only: the frame-rate monitor corrects it while playing. */
export function guessTier({ renderer, cores, isTouch }: DeviceHints): QualityTier {
  if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) return "low";
  if (cores <= 4) return "low";
  if (isTouch || /intel|mali|adreno|radeon\(tm\) graphics/i.test(renderer)) return "medium";
  return "high";
}

export function lowerTier(tier: QualityTier): QualityTier {
  return QUALITY_TIERS[Math.max(QUALITY_TIERS.indexOf(tier) - 1, 0)] ?? "low";
}

/** Returns undefined when WebGL 2 is not available. */
export function readDeviceHints(): DeviceHints | undefined {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return undefined;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return {
    renderer,
    cores: navigator.hardwareConcurrency || 4,
    isTouch: matchMedia("(pointer: coarse)").matches,
  };
}
