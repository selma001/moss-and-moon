import type { ReactNode } from "react";
import type { ItemId } from "@/game/items/items";

/* Small pictures of every item, drawn on a 48 × 48 sheet in the colours of the island. */

export const ring = (count: number, draw: (angle: number, i: number) => ReactNode) => Array.from({ length: count }, (_, i) => draw((i / count) * 360, i));

export function Daisy({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {ring(9, (angle) => <ellipse key={angle} cy="-6" rx="2.3" ry="4.6" fill={angle > 90 && angle < 270 ? "#f1e2cc" : "#fffaf0"} transform={`rotate(${angle})`} />)}
      <circle r="3.3" fill="#edbd6c" />
      <circle cx="-.8" cy="-.9" r="1.3" fill="#f9dc9c" />
    </g>
  );
}

export function Tulip({ x, y, size = 1, turn = 0 }: { x: number; y: number; size?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M-6-9 0-4l6-5c1.5 6-.5 13-6 13S-7.5-3-6-9Z" fill="#dd9298" />
      <path d="M0-12c3.5 4 4.2 12 0 16-4.2-4-3.5-12 0-16Z" fill="#f2bcba" />
    </g>
  );
}

export function Lavender({ x, y, size = 1, turn = 0 }: { x: number; y: number; size?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M0 18V-4" stroke="#668c70" strokeWidth="1.6" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} fill={i % 2 ? "#b9a8d9" : "#9a86c9"}>
          <ellipse cx={-2.4 + i * 0.3} cy={2 - i * 3.6} rx={2.7 - i * 0.3} ry="2.3" />
          <ellipse cx={2.4 - i * 0.3} cy={2 - i * 3.6} rx={2.7 - i * 0.3} ry="2.3" />
        </g>
      ))}
      <ellipse cy="-15" rx="1.7" ry="2.6" fill="#d8c6e9" />
    </g>
  );
}

export const Bell = ({ x, y, size = 1, turn = 0 }: { x: number; y: number; size?: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
    <path d="M0 0c3.2 0 3.6 3 4 6 .3 1.5 1.2 2.3 2 3-1.6.7-3 .2-4-.4-1 .9-3 .9-4 0-1 .6-2.4 1.1-4 .4.8-.7 1.7-1.5 2-3 .4-3 .8-6 4-6Z" fill="#8fa9d8" />
    <path d="M0 0c-2.5 1-2.7 4-2.9 7" stroke="#c4d3ee" strokeWidth="1.2" strokeLinecap="round" fill="none" />
  </g>
);

function Mushroom({ x, y, size = 1, cap, shade, spots, stem = "#f8ecdd", turn = 0 }: { x: number; y: number; size?: number; cap: string; shade: string; spots: string; stem?: string; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M-3.6-2c.5 4.5 0 8-1.2 11.5 3 1.8 6.6 1.8 9.6 0C3.6 6 3.1 2.5 3.6-2Z" fill={stem} />
      <path d="M1 0c.5 4 .8 7 2 10.3l1.8-.8C3.6 6 3.1 2.5 3.6-2Z" fill="#dcc3a8" opacity=".6" />
      <path d="M-13 0c0-8.5 6-13.5 13-13.5S13-8.5 13 0c-4 2.4-22 2.4-26 0Z" fill={cap} />
      <path d="M-13 0c4 2.4 22 2.4 26 0l-.5-3C8-.8-8-.8-12.5-3Z" fill={shade} />
      <ellipse cx="-5.5" cy="-6.5" rx="2.2" ry="1.9" fill={spots} />
      <ellipse cx="2" cy="-9.5" rx="2.5" ry="1.8" fill={spots} />
      <ellipse cx="7.5" cy="-5" rx="1.8" ry="1.7" fill={spots} />
    </g>
  );
}
export const Toadstool = (at: { x: number; y: number; size?: number; turn?: number }) => <Mushroom {...at} cap="#d98a88" shade="#bf6f72" spots="#fff4e4" />;
export const Glowcap = (at: { x: number; y: number; size?: number; turn?: number }) => <Mushroom {...at} cap="#a9afe4" shade="#8a94cf" spots="#f4ecff" stem="#efe6fb" />;

export const Stone = ({ x, y, size = 1, tone = "#a99da5" }: { x: number; y: number; size?: number; tone?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-10 3c-1-6 4-10 10-9.5S11-2 10 3c-1 4-19 4-20 0Z" fill={tone} />
    <path d="M-7-.5C-6-4.5-2-6 2-5.5c2.5.3 4 1.5 4.5 2.5-5-1-9 0-13.5 2.5Z" fill="#dcd1cd" />
  </g>
);
export const Moss = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-10 3c-1.5-4 1.5-6.5 4-6 .5-3 4.5-4.5 7-2.5 3-1 6 1 6 3.5C10-2 11 .5 10 3Z" fill="#7fa678" />
    <path d="M-6-1.5c.5-2 3.5-3 5-1.5C1-4.5 4-3.5 4.5-1.5" stroke="#b9d3a4" strokeWidth="1.5" strokeLinecap="round" fill="none" />
  </g>
);
export const Leaf = ({ x, y, turn = 0, size = 1, fill = "#7fa678" }: { x: number; y: number; turn?: number; size?: number; fill?: string }) => (
  <path d="M0 0c-4-3-5-8-2-13 4 3 5 8 2 13Z" fill={fill} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
);
export const stem = (d: string, width = 1.8, color = "#668c70") => <path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" />;
const Seeds = ({ at, fill, stripe }: { at: readonly (readonly [number, number, number])[]; fill: string; stripe: string }) =>
  at.map(([x, y, turn]) => (
    <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M0-8.5C4.6-4 5 2.6 3 6c-1.5 2.4-4.5 2.4-6 0C-5 2.6-4.6-4 0-8.5Z" fill={fill} />
      <path d="M0-6V6M-2.4-2V4M2.4-2V4" stroke={stripe} strokeWidth=".9" strokeLinecap="round" />
    </g>
  ));

export const ITEM_ART: Record<ItemId, ReactNode> = {
  "reading-stand": (
    <>
      <path d="M22 27h4.5l1 15h-6.5Z" fill="#8b654f" />
      <path d="M7 31 12 11h24l5 20Z" fill="#b98f6d" />
      <path d="M10.5 28 14 12.5c4-1.3 7.5-.5 10 1.2 2.5-1.7 6-2.5 10-1.2L37.5 28c-5-1.5-9.5-1-13.5 1.2-4-2.2-8.5-2.7-13.5-1.2Z" fill="#fbf1e0" />
      <path d="M24 13.7v15.5" stroke="#dcc3a8" strokeWidth="1.3" />
      <path d="m16 17 5 .6M15.3 20.5l5.7.6M14.6 24l6 .7M27.5 21l5.5-.6M27.5 24.7l6-.7" stroke="#b9a59a" strokeWidth="1.2" strokeLinecap="round" />
      <path d="m27.3 17.6 4.8-.6" stroke="#b9a8d9" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="5.5" y="29.5" width="37" height="4" rx="2" fill="#8b654f" />
      <Lavender x={24} y={20} size={0.45} turn={6} />
      <Stone x={17} y={42.5} size={0.6} /><Stone x={31} y={43} size={0.55} tone="#b3a59f" /><Moss x={24} y={43} size={0.55} />
    </>
  ),
  "wildflower-seed": (
    <>
      <path d="M12 21c-3 5-4 11-2 16 1 3 4 4 14 4s13-1 14-4c2-5 1-11-2-16Z" fill="#e3c39d" />
      <path d="M12 21c-3 5-4 11-2 16 .5 1.5 1.5 2.5 3 3-2-6-1-13 3-19Z" fill="#cfa682" />
      <path d="M11 21.5c-1.5-4 0-7 1.5-8.5 4 2 6-1.5 11.5-1.5s7.5 3.5 11.5 1.5C37 14.5 38.5 17.5 37 21.5 30 24 18 24 11 21.5Z" fill="#efd5b3" />
      <path d="M12.5 21.5c7 2.2 16 2.2 23 0" stroke="#b06f63" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <g transform="translate(24 32)">{ring(5, (angle) => <circle key={angle} cy="-3.3" r="2.3" fill="#e8afaf" transform={`rotate(${angle})`} />)}<circle r="1.9" fill="#edbd6c" /></g>
      <path d="M20 12c0-4 2-6 4-7M25 11.5c1-3 3-4 5-4" stroke="#668c70" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </>
  ),
  "pine-cone": (
    <>
      <path d="M24 8c9 5 12 14 9 24-2 7-16 7-18 0C12 22 15 13 24 8Z" fill="#8b654f" />
      {[0, 1, 2, 3, 4].map((row) => {
        const y = 14 + row * 5.4;
        const half = [4, 7, 8.6, 8.8, 7.2][row]!;
        return [-1, 0, 1].map((side) => (
          <path key={`${row}${side}`} d="M-4 0c0-3.5 8-3.5 8 0C3 4-3 4-4 0Z" fill={(row + side) % 2 ? "#b98f6d" : "#cfa682"} transform={`translate(${24 + side * half * 0.72} ${y + Math.abs(side) * 1.3})`} />
        ));
      })}
      <path d="M24 9V4.5" stroke="#7a5846" strokeWidth="2.5" strokeLinecap="round" />
      <Leaf x={24} y={7} turn={70} size={0.8} />
      <Leaf x={24} y={7} turn={-60} size={0.7} fill="#a8c69f" />
    </>
  ),
  "sunflower-seed": <Seeds fill="#5d5048" stripe="#efe0c8" at={[[13, 15, -25], [33, 13, 22], [24, 24, 4], [12, 34, 42], [36, 33, -34], [23, 38, 80]]} />,
  daisy: (
    <>
      {stem("M23 44c0-9 2-14 1-24M24 36c5-1 8-4 10-8")}
      <Leaf x={23} y={39} turn={-60} />
      <Daisy x={23} y={16} size={1.25} />
      <Daisy x={35} y={26} size={0.72} />
    </>
  ),
  tulip: (
    <>
      {stem("M23 45c1-10 0-14 1-22", 2.2)}
      <path d="M23 43c-7-3-10-10-9-18 6 4 9 10 9 18ZM24 43c5-2 8-8 9-15-6 3-9 9-9 15Z" fill="#7fa678" />
      <Tulip x={24} y={18} size={1.25} />
    </>
  ),
  lavender: (
    <>
      <Lavender x={17} y={23} size={1.05} turn={-14} />
      <Lavender x={31} y={24} size={1} turn={14} />
      <Lavender x={24} y={20} size={1.2} />
      <path d="M19 37.5c3 1.5 7 1.5 10 0" stroke="#e8afaf" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  bluebell: (
    <>
      {stem("M17 45C16 30 16 12 25 9c5-1.5 9 1 11 4")}
      <Leaf x={17} y={43} turn={-28} size={1.3} />
      <Leaf x={17} y={43} turn={32} size={1.1} fill="#a8c69f" />
      <Bell x={37} y={13} size={1.1} turn={-12} />
      <Bell x={28} y={10} size={1.15} turn={6} />
      <Bell x={20} y={15} size={1} turn={20} />
    </>
  ),
  toadstool: (
    <>
      <Moss x={24} y={41} size={1.4} />
      <Toadstool x={33} y={29} size={0.72} turn={8} />
      <Toadstool x={19} y={22} size={1.15} turn={-3} />
    </>
  ),
  glowcap: (
    <>
      <circle cx="24" cy="22" r="19" fill="#d8c6e9" opacity=".45" />
      <circle cx="24" cy="20" r="13" fill="#efe6ff" opacity=".6" />
      <Glowcap x={24} y={24} size={1.2} />
      <path d="M8 12v4M6 14h4M39 8v4M37 10h4M41 31v3M39.5 32.5h3" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  branch: (
    <>
      <path d="M6 36C16 32 26 24 41 12" stroke="#8b654f" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M7 34.5C16 31 25 24 39 12.5" stroke="#b98f6d" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M23 27c0-6-1-10-4-14M28 23c5 1 8 4 10 8" stroke="#8b654f" strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <circle cx="41" cy="12" r="2.7" fill="#e3c39d" />
      <circle cx="41" cy="12" r="1.1" fill="#b98f6d" />
      <Leaf x={19} y={14} turn={-30} size={0.8} />
      <Leaf x={38} y={31} turn={130} size={0.75} fill="#a8c69f" />
    </>
  ),
  stone: (
    <>
      <Stone x={31} y={34} size={1.1} tone="#b3a59f" />
      <Stone x={19} y={29} size={1.5} />
      <Stone x={30} y={17} size={0.85} tone="#a298ac" />
    </>
  ),
  moss: (
    <>
      <Moss x={24} y={32} size={1.85} />
      <Moss x={19} y={24} size={1.05} />
      <path d="M29 22c0-4 1-7 3-9M24 18c0-4-1-6-2-8M36 25c1-3 2-5 4-6" stroke="#668c70" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <g fill="#edbd6c"><circle cx="32.3" cy="12.5" r="1.7" /><circle cx="21.8" cy="9.5" r="1.7" /><circle cx="40.3" cy="18.5" r="1.5" /></g>
    </>
  ),
  reed: (
    <>
      <path d="M20 45C19 30 14 18 9 11c1 13 4 24 8 34ZM27 45c0-14 6-27 13-34-1 14-4 24-9 34Z" fill="#7fa678" />
      {stem("M23 45C24 32 22 26 21 20M26 45c0-10 2-15 5-20")}
      <path d="M21 19.5 20 8" stroke="#a5785c" strokeWidth="5" strokeLinecap="round" />
      <path d="M20.3 17.5 19.5 9" stroke="#c69a76" strokeWidth="1.5" strokeLinecap="round" />
      <path d="m31 25 3-8" stroke="#a5785c" strokeWidth="4.2" strokeLinecap="round" />
    </>
  ),
  "moon-blossom": (
    <>
      <circle cx="24" cy="24" r="20" fill="#f6dfe6" opacity=".7" />
      <g transform="translate(24 24)">
        {ring(5, (angle) => (
          <path key={angle} d="M0-1C-8-6-7.5-15-2.8-17L0-14.5 2.8-17C7.5-15 8-6 0-1Z" fill={angle > 90 && angle < 270 ? "#e8afaf" : "#f4c9c8"} transform={`rotate(${angle})`} />
        ))}
        {ring(5, (angle) => <path key={angle} d="M0-3v-6" stroke="#fff0ea" strokeWidth="1.3" strokeLinecap="round" transform={`rotate(${angle})`} />)}
        <circle r="3.4" fill="#f9dc9c" />
        <circle r="1.5" fill="#edbd6c" />
      </g>
    </>
  ),
  "moonbell-dew": (
    <>
      <circle cx="24" cy="27" r="18" fill="#d8c6e9" opacity=".5" />
      <path d="M24 6c7 9.5 11.5 15 11.5 21.5a11.5 11.5 0 0 1-23 0C12.5 21 17 15.5 24 6Z" fill="#a5b8e6" />
      <path d="M24 13c4.5 6 7.5 10 7.5 14.5a7.5 7.5 0 0 1-15 0C16.5 23 19.5 19 24 13Z" fill="#dfe6fb" />
      <path d="M18 28a6 6 0 0 0 4.5 5.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M38 9v5M35.5 11.5h5M9 15v4M7 17h4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  "wooden-planter": (
    <>
      {stem("M14 27v-9M24 27V14M34 27v-8", 1.6)}
      <Leaf x={18} y={27} turn={-20} size={0.7} /><Leaf x={29} y={27} turn={25} size={0.8} fill="#a8c69f" />
      <Daisy x={14} y={16} size={0.75} /><Daisy x={24.5} y={12} size={0.85} /><Daisy x={34.5} y={17} size={0.7} />
      <path d="M7 26h34v13H7Z" fill="#c99a72" />
      <path d="M7 32h34v1.5H7ZM7 26h34v2H7Z" fill="#a97f5f" />
      <path d="M6 24.5h4.5V42H6ZM37.5 24.5H42V42h-4.5Z" fill="#8b654f" />
    </>
  ),
  "flower-pot": (
    <>
      {stem("M24 28V16M17 28c0-4-2-6-3-8M31 28c0-4 2-6 3-8")}
      <Leaf x={21} y={29} turn={-35} size={0.85} /><Leaf x={28} y={29} turn={35} size={0.85} fill="#a8c69f" />
      <Tulip x={14} y={18} size={0.7} turn={-12} /><Tulip x={34} y={18} size={0.7} turn={12} /><Tulip x={24} y={14} size={0.9} />
      <path d="M11 30h26c0 6-3 13-6 14H17c-3-1-6-8-6-14Z" fill="#b79fa8" />
      <path d="M11 30h5c0 6 2 12 4 14h-3c-3-1-6-8-6-14Z" fill="#9d8792" />
      <rect x="9.5" y="27" width="29" height="4.6" rx="2.3" fill="#d3bfc0" />
    </>
  ),
  "wildflower-basket": (
    <>
      <path d="M10 27C10 2 38 2 38 27" stroke="#a97f5f" strokeWidth="2.6" fill="none" />
      <Lavender x={33} y={20} size={0.7} turn={18} /><Bell x={12} y={16} size={0.9} turn={20} /><Tulip x={25} y={17} size={0.7} />
      <Daisy x={17} y={23} size={0.65} /><Daisy x={31} y={25} size={0.6} /><Leaf x={23} y={29} turn={-20} size={0.6} />
      <path d="M8 27h32l-4 15a3 3 0 0 1-3 2H15a3 3 0 0 1-3-2Z" fill="#cfa682" />
      <path d="M10 32h28M11.3 37h25.4M15 28l2 16M21 28l1 16M27 28l-1 16M33 28l-2 16" stroke="#a97f5f" strokeWidth="1.5" />
      <rect x="7" y="25.5" width="34" height="3.6" rx="1.8" fill="#b98f6d" />
    </>
  ),
  "stone-birdbath": (
    <>
      <path d="M20 22h8l1 14 5 5H14l5-5Z" fill="#a99da5" />
      <path d="M20 22h3l-1 14-4 5h-4l5-5Z" fill="#c9bcbc" />
      <path d="M6 14h36c0 6-8 10-18 10S6 20 6 14Z" fill="#b8abb0" />
      <ellipse cx="24" cy="14" rx="18" ry="4.8" fill="#dcd1cd" />
      <ellipse cx="24" cy="14.3" rx="14.5" ry="3.3" fill="#a5d0d3" />
      <path d="M19 14.5c2 1 5 1 7 0M29 13.2c1.5.5 3 .5 4 0" stroke="#f0faf8" strokeWidth="1.1" strokeLinecap="round" fill="none" />
      <Moss x={15} y={41} size={0.6} /><Moss x={33} y={41.5} size={0.5} />
    </>
  ),
  "seed-feeder": (
    <>
      <path d="M22.5 27h3v18h-3Z" fill="#8b654f" />
      <path d="M13 16h2.5v10H13ZM32.5 16H35v10h-2.5Z" fill="#8b654f" />
      <path d="M15 25c2-5 16-5 18 0Z" fill="#6d5c50" />
      <path d="M19 23.5l1.5-1M25 22l1.5.5M28 24l1.5-1" stroke="#efe0c8" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="9" y="24.5" width="30" height="4.3" rx="1.5" fill="#cfa682" />
      <path d="M6 18 24 4l18 14-3 2.5H9Z" fill="#d2806f" />
      <path d="M24 4 6 18l3 2.5L24 9l15 11.5 3-2.5Z" fill="#e39a86" />
      <Moss x={24} y={44} size={0.7} />
    </>
  ),
  "garden-bench": (
    <>
      <path d="M8 12v31M40 12v31M13 30v11M35 30v11" stroke="#8b654f" strokeWidth="3.3" strokeLinecap="round" />
      <rect x="5" y="13" width="38" height="4.5" rx="2" fill="#d9b48f" />
      <rect x="5" y="20" width="38" height="4.5" rx="2" fill="#c99a72" />
      <path d="M8 27.5h32l3.5 5h-39Z" fill="#d9b48f" />
      <path d="M4.5 32.5h39V35a1 1 0 0 1-1 1h-37a1 1 0 0 1-1-1Z" fill="#b98f6d" />
      <Moss x={36} y={13} size={0.45} />
    </>
  ),
  "toadstool-seat": (
    <>
      <path d="M17 26c1 6 0 11-2 16h18c-2-5-3-10-2-16Z" fill="#f8ecdd" />
      <path d="M27 26c0 6 1 11 3 16h3c-2-5-3-10-2-16Z" fill="#dcc3a8" />
      <path d="M5 23c0-8 8-13 19-13s19 5 19 13c0 6-38 6-38 0Z" fill="#d98a88" />
      <path d="M5 23c0 6 38 6 38 0 0-.7 0-1.3-.2-2C40 25.5 8 25.5 5.2 21 5 21.7 5 22.3 5 23Z" fill="#bf6f72" />
      <g fill="#fff4e4"><ellipse cx="15" cy="17" rx="3.4" ry="2.2" /><ellipse cx="26" cy="14" rx="3.2" ry="1.9" /><ellipse cx="35" cy="19" rx="2.6" ry="1.9" /><ellipse cx="24" cy="20.5" rx="2.2" ry="1.3" /></g>
      <Moss x={16} y={42.5} size={0.55} /><Moss x={32} y={42.5} size={0.6} />
    </>
  ),
  "pebble-path": (
    <>
      <path d="M4 35C10 20 24 12 42 10c3 8 0 20-10 28-8 5-23 4-28-3Z" fill="#a8c69f" />
      <g transform="translate(14 32) rotate(-12)"><ellipse rx="8" ry="5" fill="#a99da5" /><ellipse cy="-1.2" rx="6.5" ry="3.2" fill="#dcd1cd" /></g>
      <g transform="translate(25 24) rotate(-10)"><ellipse rx="6.5" ry="4.2" fill="#b3a59f" /><ellipse cy="-1" rx="5" ry="2.7" fill="#e3d9d4" /></g>
      <g transform="translate(35 16) rotate(-8)"><ellipse rx="5.5" ry="3.5" fill="#a298ac" /><ellipse cy="-.9" rx="4.2" ry="2.2" fill="#dcd1cd" /></g>
      <path d="M25 35c.5-2 0-3-1-4M27 35c0-2 1-3 2-4M11 22c0-2-.5-3-1.5-4M13 22c0-2 1-3 2-3.5" stroke="#668c70" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </>
  ),
  "mossy-log": (
    <>
      <path d="M9 21h29c5 0 5 17 0 17H9Z" fill="#9b735b" />
      <path d="M14 34h24M18 29.5h16" stroke="#7a5846" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="10" cy="29.5" rx="5.5" ry="8.6" fill="#e3c39d" />
      <ellipse cx="10" cy="29.5" rx="3.5" ry="5.6" fill="none" stroke="#b98f6d" strokeWidth="1.2" />
      <ellipse cx="10" cy="29.5" rx="1.3" ry="2.2" fill="#b98f6d" />
      <Moss x={22} y={21} size={0.95} /><Moss x={34} y={22} size={0.75} />
      <Toadstool x={32} y={35} size={0.55} /><Toadstool x={24} y={38} size={0.4} turn={-8} />
    </>
  ),
  "mushroom-lantern": (
    <>
      <circle cx="32" cy="24" r="13" fill="#d8c6e9" opacity=".6" />
      <path d="M14 43c-3-12-1-26 7-34 4-3.5 9-3 11 1" stroke="#8b654f" strokeWidth="3.8" strokeLinecap="round" fill="none" />
      <path d="M13 24c-3-2-5-4-6-8" stroke="#8b654f" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M32 10v8" stroke="#cfa682" strokeWidth="1.2" />
      <Glowcap x={32} y={27} size={0.68} />
      <Leaf x={7} y={17} turn={-15} size={0.6} />
      <Stone x={12} y={43} size={0.5} /><Stone x={20} y={43.5} size={0.4} tone="#b3a59f" />
    </>
  ),
  "ring-stone": (
    <>
      <path d="M14 42c-3-12-1-32 8-36 9-2 14 8 13 36Z" fill="#a298a6" />
      <path d="M14 42c-3-12-1-32 8-36 2-.4 4 0 5.5 1C19 11 17 28 19 42Z" fill="#cabfc3" />
      <circle cx="26" cy="20" r="6.5" fill="none" stroke="#d8c6e9" strokeWidth="5" opacity=".5" />
      <circle cx="26" cy="20" r="6.5" fill="none" stroke="#b3aaf0" strokeWidth="2.2" />
      {ring(9, (angle) => <circle key={angle} cx="26" cy="13.5" r="1" fill="#fff" transform={`rotate(${angle} 26 20)`} />)}
      <Moss x={23} y={7} size={0.6} /><Moss x={14} y={42.5} size={0.6} />
      <Glowcap x={36} y={39} size={0.42} />
    </>
  ),
  "star-petal": (
    <>
      <circle cx="24" cy="24" r="17" fill="#efeafc" opacity=".7" />
      <path d="M13 37C10 25 17 11 32 7c4 14-3 27-19 30Z" fill="#c9c5f1" /><path d="M14 36c-.5-10 6-22 17-27 1 12-5 23-17 27Z" fill="#ece8fd" />
      <path d="M15 35c3-9 8-17 14-23" stroke="#b1abe6" strokeWidth="1.2" strokeLinecap="round" fill="none" /><circle cx="35" cy="33" r="1.6" fill="#fbe0a0" /><circle cx="39" cy="27" r="1" fill="#fbe0a0" />
    </>
  ),
  cloudberry: (
    <>
      <path d="M24 17c-7 3-14 0-16-6 7-2 13 0 16 6ZM24 17c7 3 14 0 16-6-7-2-13 0-16 6Z" fill="#8db47c" /><path d="M24 18V8" stroke="#668c70" strokeWidth="2" strokeLinecap="round" />
      {[[16, 24], [24, 21], [32, 24], [13, 31], [20, 30], [28, 30], [35, 31], [17, 37], [24, 38], [31, 37]].map(([x, y]) => (
        <g key={`${x}-${y}`}><circle cx={x} cy={y} r="5" fill="#eeb068" /><circle cx={x! - 1.3} cy={y! - 1.5} r="2.2" fill="#ffe0a4" /></g>
      ))}
    </>
  ),
  moonstone: (
    <>
      <circle cx="24" cy="24" r="18" fill="#e6e9fa" opacity=".7" />
      <path d="M17 39 13 18l8-12 9 9 1 24Z" fill="#b7bfe8" /><path d="m21 6-2 15 2 18h-4l-4-21Z" fill="#d9e2f8" /><path d="m21 6 9 9-3 7-8-1Z" fill="#f6f3ff" />
      <path d="m30 39 1-14 6-5 3 8-3 11Z" fill="#c9bfe9" /><path d="m37 20-3 8 1 11h-5l1-14Z" fill="#ece5fa" />
    </>
  ),
  "moonstone-lamp": (
    <>
      <circle cx="24" cy="18" r="16" fill="#e6e4fb" opacity=".75" />
      <path d="M18 32h12l1.5 6 4 5h-23l4-5Z" fill="#a99da5" /><path d="M18 32h4l-1 6-4 5h-4.5l4-5Z" fill="#c9bcbc" />
      <path d="m20 31-6-14 4-3 5 17ZM28 31l6-12-4-3-5 15Z" fill="#c4bdea" /><path d="M20.5 32V10l3.5-6 3.5 6v22Z" fill="#dfe6fb" /><path d="M24 4v28h-3.5V10Z" fill="#fbf9ff" />
      <path d="M24 34c-6 1-12-1-14-6 7-1 12 1 14 6ZM24 34c6 1 12-1 14-6-7-1-12 1-14 6Z" fill="#cfcbf5" /><path d="M24 35c-3-2-4-5-3-8h6c1 3 0 6-3 8Z" fill="#f1eeff" />
    </>
  ),
  "moon-orb": (
    <>
      <circle cx="24" cy="18" r="16" fill="#e6daf5" opacity=".7" />
      <path d="M20 30h8l1.5 9 4 4h-19l4-4Z" fill="#a99da5" />
      <path d="M20 30h3l-1 9-3.5 4h-4l4-4Z" fill="#c9bcbc" />
      <circle cx="24" cy="18" r="11" fill="#f1e6fb" />
      <path d="M31 9.5a11 11 0 0 1-13.5 17.4A11 11 0 0 0 31 9.5Z" fill="#cdb9ec" />
      <circle cx="20" cy="14" r="2.5" fill="#fff" />
      <path d="M24 32c-6 1-11-1-13-6 6-1 11 1 13 6ZM24 32c6 1 11-1 13-6-6-1-11 1-13 6Z" fill="#f0c0c0" />
      <path d="M24 33c-3-2-4-6-3-9h6c1 3 0 7-3 9Z" fill="#fadcda" />
    </>
  ),
};

export function ItemArt({ item, className = "size-12" }: { item: ItemId; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {ITEM_ART[item]}
    </svg>
  );
}
