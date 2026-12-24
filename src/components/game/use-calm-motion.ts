import { useSyncExternalStore } from "react";
import { useSettingsStore } from "@/store/settings-store";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when idle movement should be stilled. */
export function useCalmMotion(): boolean {
  const systemPrefersCalm = useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches);
  const motion = useSettingsStore((state) => state.motion);
  return motion === "system" ? systemPrefersCalm : motion === "calm";
}
