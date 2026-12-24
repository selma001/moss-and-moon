import { Color, DoubleSide, type Material, MeshLambertMaterial, ShaderChunk } from "three";
import type { MaterialName } from "../models/model";

/** Values that change every frame, shared by every material that uses them. */
export interface SceneUniforms {
  time: { value: number };
  /** Like time, but runs faster the harder the wind blows. */
  breeze: { value: number };
  /** Strength of the wind. 1 is a light breeze. */
  wind: { value: number };
  rain: { value: number };
  /** 0 when dry, 1 when soaked. Dries slowly after rain. */
  wet: { value: number };
  /** Seasonal colour, multiplied over leaves and grass. */
  leaves: { value: Color };
  /** 0 by day, 1 in full night. */
  night: { value: number };
}

export interface MaterialKit {
  uniforms: SceneUniforms;
  materials: Record<MaterialName, Material>;
  /** For the plants of the simulation, whose parts grow separately. See models/plants.ts. */
  growing: Material;
  /** For creatures, whose parts move separately. See models/creatures.ts. */
  moving: Material;
  dispose(): void;
}

interface Traits {
  /** How far the wind moves a point, per unit of height. */
  sway?: number;
  /** Glow by day and by night. */
  glow?: readonly [day: number, night: number];
  /** Scales each part of a plant by how far it has grown. */
  grows?: boolean;
  /** Parts can shine after dark, each by its own amount. */
  shines?: boolean;
  /** Moves each part of a creature as its pose says. */
  poses?: boolean;
}

function pastel(uniforms: SceneUniforms, { sway = 0, glow, grows = false, shines = false, poses = false }: Traits, leafy: boolean) {
  const material = new MeshLambertMaterial({ vertexColors: true, ...(leafy && { side: DoubleSide }) });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.breeze;
    shader.uniforms.uWet = uniforms.wet;
    shader.uniforms.uLeaves = uniforms.leaves;
    shader.uniforms.uWind = uniforms.wind;
    shader.uniforms.uNight = uniforms.night;
    // Hovered and selected copies glow softly: a little more of their own colour, and a warm rim.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glint;\nvarying float vGlint;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlint = glint;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlint;\nuniform float uWet;\nuniform vec3 uLeaves;")
      // Wet surfaces turn darker and a little richer.
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${leafy && !poses ? "diffuseColor.rgb *= uLeaves;" : ""}
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.8), diffuseColor.rgb + 0.4, 0.4), uWet);`)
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
          float bend = ${sway.toFixed(3)} * max(transformed.y, 0.0) * uWind;
          transformed.x += gust * bend;
          transformed.z += 0.6 * sin(uTime * 0.9 + anchor.x) * bend;
          transformed.y += 0.012 * uWind * min(transformed.y, 1.0) * sin(uTime * 2.6 + position.x * 9.0 + position.z * 7.0);`,
        );
    }
    if (grows) {
      // Runs before the sway above, because each replacement goes directly after the include.
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 part;\nattribute vec4 growth;\nattribute float shine;\nvarying float vShine;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float size = part.w < 0.5 ? 1.0 : part.w < 1.5 ? growth.x : part.w < 2.5 ? growth.y : part.w < 3.5 ? growth.z : growth.w;
          // Buds and flowers are attached to the foliage, and open from where they are attached.
          transformed = part.xyz * growth.y + (position - part.xyz) * size;
          vShine = shine;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying float vShine;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vShine * mix(0.08, 0.8, uNight);");
    }
    if (shines) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float shine;\nvarying float vShine;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShine = shine;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying float vShine;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vShine * mix(0.08, 0.85, uNight);");
    }
    if (poses) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          attribute vec4 part;
          attribute vec4 pose; // eyes, feet, crest, arms
          attribute float shine;
          attribute float glow;
          varying float vShine;
          mat2 turn(float angle) { return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)); }`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vec3 local = position - part.xyz;
          if (part.w < 0.5) {}
          else if (part.w < 1.5) local.y *= step(0.12, pose.x) * pose.x;
          else if (part.w < 2.5) local *= 1.0 - step(0.12, pose.x);
          else if (part.w < 4.5) {
            float foot = part.w < 3.5 ? -pose.y : pose.y;
            local.z += foot * 0.055;
            local.y += max(foot, 0.0) * 0.03;
          }
          else if (part.w < 5.5) { local.yz = turn(-pose.z) * local.yz; local.xy = turn(pose.z * 0.6) * local.xy; }
          else local.xy = turn(part.w < 6.5 ? -pose.w : pose.w) * local.xy;
          // Closed eyes are not drawn at all: a flat eye would still show as a line of its own.
          if (part.w > 0.5 && part.w < 1.5 && pose.x < 0.12) local = vec3(0.0, 0.0, -0.06);
          transformed = part.xyz + local;
          vShine = shine * glow;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vShine;")
        // A light rim lifts small figures off the grass behind them.
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
          totalEmissiveRadiance += vColor.rgb * (0.07 + edge * 0.14 + vShine * 0.85);`);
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
  material.customProgramCacheKey = () => `pastel-${sway}-${glow?.join("-") ?? "none"}-${leafy}-${grows}-${shines}-${poses}`;
  return material;
}

/** One material per kind of surface, shared across the whole island. */
export function createMaterialKit(): MaterialKit {
  const uniforms: SceneUniforms = {
    time: { value: 0 },
    breeze: { value: 0 },
    wind: { value: 1 },
    rain: { value: 0 },
    wet: { value: 0 },
    leaves: { value: new Color(1, 1, 1) },
    night: { value: 0 },
  };
  const growing = pastel(uniforms, { sway: 0.07, grows: true }, true);
  const moving = pastel(uniforms, { poses: true }, true);
  const materials: Record<MaterialName, Material> = {
    solid: pastel(uniforms, {}, false),
    canopy: pastel(uniforms, { sway: 0.012 }, true),
    grass: pastel(uniforms, { sway: 0.11 }, true),
    window: pastel(uniforms, { glow: [0.05, 0.95] }, false),
    spirit: pastel(uniforms, { glow: [0.08, 0.9] }, false),
    crafted: pastel(uniforms, { shines: true }, false),
  };
  // Decorations hold flowers, whose petals are seen from both sides.
  materials.crafted.side = DoubleSide;
  return { uniforms, materials, growing, moving, dispose: () => [...Object.values(materials), growing, moving].forEach((material) => material.dispose()) };
}
