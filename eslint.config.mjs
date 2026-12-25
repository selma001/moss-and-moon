import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const viewImports = ["@/server/*", "@anthropic-ai/*", "react", "react-dom", "three", "@react-three/*", "zustand", "@/components/*", "@/store/*"];

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".next/**", "next-env.d.ts", "test-results/**", "playwright-report/**"]),
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
  {
    // The simulation must stay runnable without a browser, renderer or store.
    files: ["src/game/{simulation,time,world,environment,plants,creatures,save,interaction,items,gathering,crafting,placement,discovery,friendship,conversation}/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: viewImports }] },
  },
  {
    // The server holds the key for conversations. Nothing that reaches the browser may import it.
    files: ["src/{components,store,lib}/**/*.{ts,tsx}", "src/app/**/*.tsx"],
    rules: { "no-restricted-imports": ["error", { patterns: ["@/server/*", "@anthropic-ai/*"] }] },
  },
  {
    // Determinism: time and randomness are always passed in.
    files: ["src/game/{simulation,time,world,environment,plants,creatures,interaction,items,gathering,crafting,placement,discovery,friendship,conversation}/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Use createRng with a world seed." },
        { object: "Date", property: "now", message: "Take `now` as a parameter." },
      ],
    },
  },
]);
