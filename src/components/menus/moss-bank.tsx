interface Frond {
  x: number;
  y: number;
  size: number;
  lean: number;
  color: string;
}

const FRONDS: readonly Frond[] = [
  { x: 120, y: 200, size: 150, lean: 14, color: "#668c70" },
  { x: 190, y: 190, size: 105, lean: 30, color: "#a8c69f" },
  { x: 60, y: 220, size: 120, lean: -12, color: "#a8c69f" },
  // These two stay in view on narrow screens.
  { x: 548, y: 190, size: 96, lean: -18, color: "#a8c69f" },
  { x: 906, y: 178, size: 112, lean: 20, color: "#a8c69f" },
  { x: 1260, y: 190, size: 160, lean: -16, color: "#668c70" },
  { x: 1185, y: 180, size: 100, lean: -34, color: "#a8c69f" },
  { x: 1350, y: 215, size: 125, lean: 10, color: "#a8c69f" },
];

const LEAFLETS = 9;

/** One fern frond: a curved stem with leaflets that shrink towards the tip. */
function Fern({ x, y, size, lean, color }: Frond) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`} fill={color} stroke={color}>
      <path d={`M0 0 Q ${size * 0.06} ${-size * 0.5} 0 ${-size}`} fill="none" strokeWidth={3} strokeLinecap="round" />
      {Array.from({ length: LEAFLETS }, (_, i) => {
        const along = 0.18 + (i / LEAFLETS) * 0.8;
        const length = Math.round(size * 0.3 * (1 - along * 0.8));
        const at = `translate(${Math.round(size * 0.1 * along * (1 - along) * 10) / 10} ${Math.round(-size * along)})`;
        return [-1, 1].map((side) => (
          <ellipse
            key={`${i}${side}`}
            transform={`${at} rotate(${side * 28}) translate(${(side * length) / 2} 0)`}
            rx={length / 2}
            ry={length * 0.17}
            stroke="none"
          />
        ));
      })}
    </g>
  );
}

function Mushroom({ x, y, size, cap }: { x: number; y: number; size: number; cap: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-5 0 C-4 -12 -4 -18 -4 -24 H4 C4 -18 4 -12 6 0Z" fill="#f8ecdd" />
      <path d="M-22 -22 C-20 -44 20 -44 22 -22 C12 -17 -12 -17 -22 -22Z" fill={cap} />
      <circle cx="-8" cy="-30" r="2.6" fill="#f8ecdd" />
      <circle cx="4" cy="-34" r="2" fill="#f8ecdd" />
      <circle cx="12" cy="-27" r="2.3" fill="#f8ecdd" />
    </g>
  );
}

export function MossBank({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 210 C180 110 360 150 520 180 C700 120 900 130 1010 175 C1160 120 1320 130 1440 200 V400 H0Z" fill="#48685a" />
      {FRONDS.map((frond) => (
        <Fern key={frond.x} {...frond} />
      ))}
      <path d="M0 250 C160 170 330 195 480 225 C640 160 830 165 980 220 C1130 175 1300 185 1440 245 V400 H0Z" fill="#668c70" />
      <Mushroom x={436} y={222} size={1.25} cap="#e8afaf" />
      <Mushroom x={478} y={232} size={0.8} cap="#e8afaf" />
      <Mushroom x={1000} y={222} size={1.05} cap="#b9a8d9" />
      <path d="M0 330 C200 260 420 290 620 310 C860 270 1180 260 1440 325 V400 H0Z" fill="#7ea283" />
    </svg>
  );
}
