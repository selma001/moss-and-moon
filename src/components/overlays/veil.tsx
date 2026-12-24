/** Covers the world until its first frame is drawn. */
export function Veil({ lifted = false }: { lifted?: boolean }) {
  return (
    <div
      className={`absolute inset-0 z-20 grid place-items-center bg-forest transition-opacity duration-700 ${lifted ? "pointer-events-none opacity-0" : ""}`}
      role="status"
      aria-hidden={lifted}
    >
      <p className="font-display text-2xl text-cream">Finding your island…</p>
    </div>
  );
}
