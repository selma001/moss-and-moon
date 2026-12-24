import { DoubleSide, type Material, MeshLambertMaterial, ShaderChunk } from "three";
import type { MaterialName } from "../models/model";

/** Values that change every frame, shared by every material that uses them. */
export interface SceneUniforms {
  time: { value: number };
  wind: { value: number };
  /** 0 by day, 1 in full night. */
  night: { value: number };
}

export interface MaterialKit {
  uniforms: SceneUniforms;
  materials: Record<MaterialName, Material>;
  dispose(): void;
}

interface Traits {
  /** How far the wind moves a point, per unit of height. */
  sway?: number;
  /** Glow by day and by night. */
  glow?: readonly [day: number, night: number];
}

function pastel(uniforms: SceneUniforms, { sway = 0, glow }: Traits, leafy: boolean) {
  const material = new MeshLambertMaterial({ vertexColors: true, ...(leafy && { side: DoubleSide }) });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.time;
    shader.uniforms.uWind = uniforms.wind;
    shader.uniforms.uNight = uniforms.night;
    // Hovered and selected copies glow softly: a little more of their own colour, and a warm rim.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glint;\nvarying float vGlint;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlint = glint;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlint;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += vGlint * (vColor.rgb * 0.15 + vec3(1.0, 0.85, 0.6) * rim * 0.18);`,
      );
    if (sway > 0) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWind;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec2 anchor = instanceMatrix[3].xz;
          #else
            vec2 anchor = vec2(0.0);
          #endif
          // One slow gust crosses the island; leaves add a small flutter of their own.
          float gust = sin(uTime * 1.1 - anchor.x * 0.7 + anchor.y * 0.4) + 0.4 * sin(uTime * 2.3 + anchor.y * 1.7);
          float bend = ${sway.toFixed(3)} * max(position.y, 0.0) * uWind;
          transformed.x += gust * bend;
          transformed.z += 0.6 * sin(uTime * 0.9 + anchor.x) * bend;
          transformed.y += 0.012 * uWind * min(position.y, 1.0) * sin(uTime * 2.6 + position.x * 9.0 + position.z * 7.0);`,
        );
    }
    if (leafy) {
      // Leaves are lit by the shape they belong to, so both sides must shade alike.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"),
      );
    }
    if (glow) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNight;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * mix(${glow[0].toFixed(2)}, ${glow[1].toFixed(2)}, uNight);`,
        );
    }
  };
  // Without this, Three.js would share one shader between materials with different traits.
  material.customProgramCacheKey = () => `pastel-${sway}-${glow?.join("-") ?? "none"}-${leafy}`;
  return material;
}

/** One material per kind of surface, shared across the whole island. */
export function createMaterialKit(): MaterialKit {
  const uniforms: SceneUniforms = { time: { value: 0 }, wind: { value: 1 }, night: { value: 0 } };
  const materials: Record<MaterialName, Material> = {
    solid: pastel(uniforms, {}, false),
    canopy: pastel(uniforms, { sway: 0.012 }, true),
    grass: pastel(uniforms, { sway: 0.11 }, true),
    window: pastel(uniforms, { glow: [0.05, 0.95] }, false),
    spirit: pastel(uniforms, { glow: [0.08, 0.9] }, false),
  };
  return { uniforms, materials, dispose: () => Object.values(materials).forEach((material) => material.dispose()) };
}
