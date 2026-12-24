import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { QualitySetting, QualityTier } from "@/game/quality/quality";

export type MotionSetting = "system" | "calm" | "full";

const savedSettingsSchema = z.object({
  quality: z.enum(["auto", "low", "medium", "high"]).catch("auto"),
  motion: z.enum(["system", "calm", "full"]).catch("system"),
});

interface SettingsStore {
  quality: QualitySetting;
  motion: MotionSetting;
  /** What "auto" currently resolves to. Measured every session, never saved. */
  autoTier: QualityTier;
  setQuality(quality: QualitySetting): void;
  setMotion(motion: MotionSetting): void;
  setAutoTier(tier: QualityTier): void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      quality: "auto",
      motion: "system",
      autoTier: "medium",
      setQuality: (quality) => set({ quality }),
      setMotion: (motion) => set({ motion }),
      setAutoTier: (autoTier) => set({ autoTier }),
    }),
    {
      name: "moss-and-moon:settings",
      version: 1,
      partialize: ({ quality, motion }) => ({ quality, motion }),
      merge: (saved, current) => {
        const parsed = savedSettingsSchema.safeParse(saved);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);

export const selectTier = (state: SettingsStore): QualityTier =>
  state.quality === "auto" ? state.autoTier : state.quality;
