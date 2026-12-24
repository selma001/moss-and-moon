import Link from "next/link";
import { type RefObject, useState } from "react";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { useSettingsStore } from "@/store/settings-store";
import { selectWorld, useWorldStore } from "@/store/world-store";

const QUALITY_OPTIONS = [
  { value: "auto", label: "Auto" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
] as const;

const MOTION_OPTIONS = [
  { value: "system", label: "Match device" },
  { value: "calm", label: "Still" },
  { value: "full", label: "Moving" },
] as const;

function StartOver({ onStartOver, onDone }: { onStartOver: () => Promise<void>; onDone: () => void }) {
  const [step, setStep] = useState<"idle" | "confirming" | "working" | "failed">("idle");
  const islandName = useWorldStore((state) => selectWorld(state)?.islandName);

  if (step === "idle") {
    return (
      <button type="button" onClick={() => setStep("confirming")} className="font-bold underline underline-offset-4">
        Start a new island
      </button>
    );
  }

  const confirm = async () => {
    setStep("working");
    try {
      await onStartOver();
      setStep("idle");
      onDone();
    } catch (error) {
      console.error("Could not start a new island", error);
      setStep("failed");
    }
  };

  return (
    <div className="rounded-2xl bg-petal/50 p-4">
      <p className="leading-snug">
        {step === "failed"
          ? `The new island couldn’t be created. ${islandName} is still here.`
          : `This permanently deletes ${islandName}. You can’t get it back.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={step === "working"}
          onClick={() => void confirm()}
          className="rounded-full bg-forest px-4 py-2 text-sm font-bold text-parchment disabled:opacity-60"
        >
          {step === "failed" ? "Try again" : `Delete ${islandName}`}
        </button>
        <button type="button" onClick={() => setStep("idle")} className="rounded-full px-4 py-2 text-sm font-bold">
          Keep it
        </button>
      </div>
    </div>
  );
}

interface SettingsPanelProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onStartOver: () => Promise<void>;
}

export function SettingsPanel({ dialogRef, onStartOver }: SettingsPanelProps) {
  const { quality, motion, autoTier, setQuality, setMotion } = useSettingsStore();
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-title"
      // A click on the dialog element itself can only land on the backdrop.
      onClick={(event) => event.target === event.currentTarget && close()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[2rem] bg-parchment text-forest shadow-soft open:animate-settle"
    >
      <div className="flex flex-col gap-6 p-7">
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="font-display text-2xl font-bold">
            Settings
          </h2>
          <button type="button" onClick={close} className="rounded-full bg-parchment-deep px-4 py-1.5 text-sm font-bold">
            Done
          </button>
        </div>
        <ChoiceGroup
          label="Detail"
          name="quality"
          value={quality}
          options={QUALITY_OPTIONS}
          onChange={setQuality}
          hint={quality === "auto" ? `Using ${autoTier} on this device.` : undefined}
        />
        <ChoiceGroup label="Idle movement" name="motion" value={motion} options={MOTION_OPTIONS} onChange={setMotion} />
        <div>
          <h3 className="font-bold">Looking around</h3>
          <p className="mt-1 text-sm leading-relaxed text-forest-soft">
            Drag to turn, scroll or pinch to zoom, and drag with the right button or two fingers to move. On a keyboard, use the arrow keys, + and −. Click or tap something to learn about it, and press Escape to let go. While you place something, Q and E turn it.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 border-t border-parchment-deep pt-5">
          <Link href="/" className="font-bold underline underline-offset-4">
            Back to the title screen
          </Link>
          <StartOver onStartOver={onStartOver} onDone={close} />
        </div>
      </div>
    </dialog>
  );
}
