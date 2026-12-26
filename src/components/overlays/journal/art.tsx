import type { ReactNode } from "react";
import { Bell, Daisy, Glowcap, ITEM_ART, Lavender, Leaf, Moss, ring, stem, Stone, Toadstool, Tulip } from "@/components/ui/item-art";
import type { Picture, PictureId } from "@/game/discovery/definitions";
import type { Reward } from "@/game/discovery/milestones";
import type { ItemId } from "@/game/items/items";
import type { SpeciesId } from "@/game/plants/species";

const INK = "#4b625c";
const Eyes = ({ x = 24, y, gap = 5, size = 1.9 }: { x?: number; y: number; gap?: number; size?: number }) => (
  <g fill={INK}>
    <circle cx={x - gap} cy={y} r={size} /><circle cx={x + gap} cy={y} r={size} />
    <g fill="#fff"><circle cx={x - gap + 0.6} cy={y - 0.7} r={size * 0.33} /><circle cx={x + gap + 0.6} cy={y - 0.7} r={size * 0.33} /></g>
  </g>
);
const smile = (x: number, y: number) => <path d={`M${x - 2} ${y}q2 1.8 4 0`} stroke={INK} strokeWidth="1.1" strokeLinecap="round" fill="none" />;
const Cheeks = ({ y, gap = 8.5 }: { y: number; gap?: number }) => <g fill="#e8afaf" opacity=".75"><ellipse cx={24 - gap} cy={y} rx="2.2" ry="1.4" /><ellipse cx={24 + gap} cy={y} rx="2.2" ry="1.4" /></g>;
const Ground = ({ y = 42, fill = "#bcd4a4", wide = 19 }: { y?: number; fill?: string; wide?: number }) => <ellipse cx="24" cy={y} rx={wide} ry="3.4" fill={fill} opacity=".75" />;
const Blob = ({ at, fill }: { at: readonly (readonly [number, number, number])[]; fill: string }) => <g fill={fill}>{at.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>;

type OwnPicture = Exclude<PictureId, ItemId>;

const DRAWINGS: Record<OwnPicture, ReactNode> = {
  nimbling: (
    <>
      <Ground />
      <g fill="#a497c6"><rect x="15" y="34" width="4" height="8" rx="2" /><rect x="21" y="35" width="4" height="8" rx="2" /><rect x="28" y="35" width="4" height="8" rx="2" /></g>
      <Blob fill="#e2dcf3" at={[[17, 29, 9], [27, 31, 9], [35, 27, 6.5], [12, 24, 5.5]]} />
      <Blob fill="#faf7ff" at={[[16, 24, 8], [25, 26, 9.5], [34, 24, 6], [21, 18, 6], [29, 13, 5.5], [33, 8.5, 3.4], [31, 5.5, 2]]} />
      <path d="M22 20c-4-2-8-1-9 2 3 2 7 2 9 0ZM38 20c4-2 7-1 8 2-3 2-6 2-8 0Z" fill="#b5a8d8" />
      <ellipse cx="30" cy="22" rx="8.6" ry="8" fill="#cdc1e8" /><ellipse cx="30" cy="26" rx="4.6" ry="3.2" fill="#ece4f7" />
      <Eyes x={30} y={21} gap={4.4} size={1.8} /><g fill="#eda9c0" opacity=".7"><ellipse cx="23.7" cy="24.4" rx="1.9" ry="1.2" /><ellipse cx="36.3" cy="24.4" rx="1.9" ry="1.2" /></g>
      <ellipse cx="30" cy="25" rx="1.3" ry=".9" fill="#7d6e98" />{smile(30, 26.6)}
    </>
  ),
  starflower: (
    <>
      <Ground fill="#c3cfc4" />
      {stem("M24 42V22M24 40C22 32 16 28 12 27M24 40c2-7 7-10 11-11", 1.8, "#6f9b95")}
      <path d="M24 42c-6-1-11-4-12-9 6 0 11 3 12 9ZM24 42c6-1 11-4 12-9-6 0-11 3-12 9Z" fill="#a9ccc3" />
      {([[24, 17, 1], [11, 26, 0.55], [36, 28, 0.6]] as const).map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <circle r="15" fill="#efeafc" opacity=".55" />
          {ring(5, (angle) => <path key={angle} d="M0 0C-5-4-4-10 0-14.5 4-10 5-4 0 0Z" fill={angle > 90 && angle < 270 ? "#c9c5f1" : "#e4e0fb"} transform={`rotate(${angle})`} />)}
          {ring(5, (angle) => <path key={angle} d="M0 0C-2-2-1.6-5 0-7 1.6-5 2-2 0 0Z" fill="#fbe7ae" transform={`rotate(${angle + 36})`} />)}
          <circle r="2.6" fill="#ffd98a" />
        </g>
      ))}
    </>
  ),
  waystone: (
    <>
      <Ground />
      <path d="M14 41C12 28 14 12 22 7c7-3 13 3 13 13 0 8 1 15-1 21Z" fill="#a69ba9" /><path d="M16 40c-2-13 0-26 7-31 6-2 9 3 9 11 0 8 1 14-1 20Z" fill="#cbc0c8" />
      <g stroke="#7f73a5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M21 18.5v-4.6h5v4.6" /><circle cx="23.8" cy="23.5" r="2.5" /><path d="M20.5 29h6.6M21.7 31.2h4.2" /></g>
      <path d="m24 33.8 1.8 1.9-1.8 1.9-1.8-1.9Z" fill="#7f73a5" />
      <Moss x={13} y={41} size={0.55} /><Moss x={34} y={41} size={0.6} />
    </>
  ),
  "silver-willow": (
    <>
      <Ground fill="#c3cfc4" />
      <path d="M22 42c1-8 0-14-1-20h6c-1 7-1 13 1 20Z" fill="#a69bb0" />
      <Blob fill="#a9c4b5" at={[[24, 13, 9], [14, 16, 7], [34, 16, 7]]} /><Blob fill="#d3e2d6" at={[[22, 10, 5.5], [13, 14, 4], [32, 12.5, 4.4]]} />
      <g strokeWidth="2.4" strokeLinecap="round" fill="none"><path d="M8 17c-2 7-1 13-2 18M13 21c-1 6 0 10-1 15M18 21c0 5 0 8-1 11M31 21c0 5 1 8 1 11M36 21c0 6 1 11 1 15M41 17c1 7 1 13 2 18" stroke="#b9cfc4" /><path d="M10.5 20c-1 6 0 9-1 13M39 20c0 6 1 9 1 13M15.5 22v8M33.5 22v8" stroke="#e6efea" /></g>
    </>
  ),
  fleece: (
    <>
      <path d="M3 13c13-4 27-4 42 1" stroke="#a69bb0" strokeWidth="3" strokeLinecap="round" fill="none" />
      <g stroke="#b9cfc4" strokeWidth="2.4" strokeLinecap="round" fill="none"><path d="M9 12c-1 9 0 18-1 27M16 11c0 5 0 8-1 12M33 11c1 5 0 7 1 11M41 13c0 9 1 17 0 26" /></g>
      <Blob fill="#ddd6ee" at={[[24, 25, 8], [17, 28, 5.5], [31, 28, 5.5]]} /><Blob fill="#faf7ff" at={[[22, 22, 7], [29, 24, 5.5], [17, 25, 4.5], [25, 17, 3.6]]} />
      <path d="M24 12v4" stroke="#a69bb0" strokeWidth="1.8" strokeLinecap="round" /><path d="M19 23c2-2 5-2 6 0M26 26c2-1 4-1 5 1" stroke="#cfc7e6" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    </>
  ),
  mossling: (
    <>
      <Ground />
      <path d="M24 14c-1-4-5-7-10-7 0 5 4 8 10 7ZM24 14c0-5 4-9 10-10 1 6-4 10-10 10Z" fill="#7fa678" />
      <path d="M24 15v-3" stroke="#668c70" strokeWidth="1.8" strokeLinecap="round" />
      <Blob fill="#84ad78" at={[[24, 28, 12.5], [14, 31, 6], [34, 31, 6], [17, 21, 5.5], [31, 21, 5.5], [24, 18, 5.5], [18, 38, 5], [30, 38, 5]]} />
      <Blob fill="#a3c493" at={[[19, 20, 3.6], [27, 18.5, 3.4], [14, 27, 2.6], [34, 28, 2.2]]} />
      <ellipse cx="24" cy="30" rx="9" ry="7.5" fill="#f1e4cc" />
      <path d="m33 19 2-4" stroke="#f3e4cc" strokeWidth="2.2" strokeLinecap="round" /><path d="M30.5 14.5c.5-4 8.5-3.5 8.5.8-2 1.5-6.5 1.2-8.5-.8Z" fill="#d2766a" /><circle cx="34" cy="12.7" r=".8" fill="#fff3e4" /><circle cx="37" cy="13.7" r=".6" fill="#fff3e4" />
      <Eyes y={29} /><Cheeks y={32.5} gap={6.8} />{smile(24, 32.5)}
      <ellipse cx="18.5" cy="42" rx="3.6" ry="2.1" fill="#668c70" /><ellipse cx="29.5" cy="42" rx="3.6" ry="2.1" fill="#668c70" />
    </>
  ),
  lumi: (
    <>
      <path d="M21 24C12 12 4 13 3 19c-1 7 7 12 17 10ZM27 24c9-12 17-11 18-5 1 7-7 12-17 10Z" fill="#c9dcf8" /><path d="M20 27C12 25 7 29 9 33.5c2 4 8 2.5 12-2ZM28 27c8-2 13 2 11 6.5-2 4-8 2.5-12-2Z" fill="#d8caf4" />
      <path d="M19 22C13 16 8 16 7 19M29 22c6-6 11-6 12-3" stroke="#f1edff" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M22 11c-.5-4-3-6-6-6.5M26 11c.5-4 3-6 6-6.5" stroke="#b09be0" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M24 8c2 4 9.5 9 9.5 17.5 0 6-4 9.5-9.5 9.5s-9.5-3.5-9.5-9.5C14.5 17 22 12 24 8Z" fill="#c3aeee" /><path d="M24 12c1.5 3.5 7 7.5 7 14 0 4.5-3 7-7 7s-7-2.5-7-7c0-6.5 5.5-10.5 7-14Z" fill="#dccff8" />
      <path d="M15 31c-1 5-3 7-5 9 4 .5 6-.5 8-2 1 3 2.5 5 6 6.5 3.5-1.5 5-3.5 6-6.5 2 1.5 4 2.5 8 2-2-2-4-4-5-9-5 4-13 4-18 0Z" fill="#bcaaf0" /><path d="M20 34c-.5 3-.5 6 0 8M28 34c.5 3 .5 6 0 8M24 35v9" stroke="#e6defb" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="24" cy="31" rx="4.5" ry="3.7" fill="#ffe7a8" />
      <g fill="#ffd982"><circle cx="15.5" cy="4.5" r="2.6" /><circle cx="32.5" cy="4.5" r="2.6" /></g><g fill="#fff6d8"><circle cx="15" cy="4" r="1" /><circle cx="32" cy="4" r="1" /></g>
      <Eyes y={23} gap={4.3} size={1.8} /><Cheeks y={26} gap={6.5} />{smile(24, 25.8)}
    </>
  ),
  puffkin: (
    <>
      <Ground />
      <path d="M15 19C10 12 10 4 14 3.5c4-.4 7 7 7 13ZM33 19c5-7 5-15 1-15.5-4-.4-7 7-7 13Z" fill="#f3d6c4" />
      <path d="M15.5 15c-2-4-2.5-8-.8-8.5 1.7-.4 3.3 4 3.5 8ZM32.5 15c2-4 2.5-8 .8-8.5-1.7-.4-3.3 4-3.5 8Z" fill="#eab5ab" />
      <circle cx="38" cy="33" r="4.5" fill="#fff6ea" />
      <Blob fill="#fbe9d8" at={[[24, 28, 13], [13, 27, 5.5], [35, 27, 5.5], [15, 35, 5.5], [33, 35, 5.5], [18, 18, 5], [30, 18, 5], [24, 16.5, 5]]} />
      <Blob fill="#fff6ea" at={[[24, 33, 7], [18.5, 18.5, 2.6], [27, 17, 2.6]]} />
      <Eyes y={26} gap={5.5} size={2.1} /><Cheeks y={29.5} gap={9} />
      <path d="M22.8 28.5h2.4L24 30Z" fill="#d98a88" />{smile(24, 30.8)}
      <ellipse cx="18" cy="41.5" rx="3.8" ry="2.2" fill="#f0d3bf" /><ellipse cx="30" cy="41.5" rx="3.8" ry="2.2" fill="#f0d3bf" />
    </>
  ),
  dewdrop: (
    <>
      <Ground fill="#a5d0d3" y={41.5} />
      <path d="M24 5c4 8 14 14 14 24.5C38 38 32 41.5 24 41.5S10 38 10 29.5C10 19 20 13 24 5Z" fill="#8fc3cf" />
      <path d="M24 11c3 6.5 10.5 11.5 10.5 19 0 6-4.5 9-10.5 9s-10.5-3-10.5-9C13.5 22.5 21 17.5 24 11Z" fill="#b4dbe0" />
      <Leaf x={24} y={9} turn={-70} size={0.75} /><Leaf x={24} y={9} turn={75} size={0.75} fill="#9ccb8c" /><g transform="translate(24 8.5)">{([-55, 55, -28, 28, 0] as const).map((turn) => <path key={turn} d="M0 0c-2.5-2-2.5-5 0-6.8 2.5 1.8 2.5 4.8 0 6.8Z" fill={turn ? "#f2b3c3" : "#ffe4ec"} transform={`rotate(${turn})`} />)}<circle cy="-.8" r="1.2" fill="#f5cf6d" /></g>
      <path d="M16.5 27c.5-3.5 2.5-6 4.5-8" stroke="#eefafa" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <g stroke={INK} strokeWidth="1.7" strokeLinecap="round" fill="none"><path d="M16.5 29.5q2.3 2 4.6 0M26.9 29.5q2.3 2 4.6 0" /></g>
      <Cheeks y={33} />{smile(24, 33)}
    </>
  ),
  friendship: (
    <>
      <Ground />
      <Blob fill="#84ad78" at={[[15, 32, 9.5], [8, 35, 4], [12, 25, 4.2], [18, 24, 4.2]]} /><Blob fill="#a3c493" at={[[12, 25, 2.6], [8, 33, 2]]} />
      <ellipse cx="16" cy="33.5" rx="6.3" ry="5.4" fill="#f1e4cc" /><path d="M15 22c-1-3-4-5-7-4 .5 3 3 5 7 4ZM15 22c0-4 3-6 7-6 0 4-3 6-7 6Z" fill="#7fa678" />
      <path d="M29 24c-2.5-5-2.5-10 0-10.5 2.5-.4 4 4.5 4 9ZM37 23.500c2.5-5 2.5-9 .5-9.5-2.5-.4-3.5 4-3.8 9Z" fill="#eab5ab" />
      <Blob fill="#fbe9d8" at={[[33, 32.5, 9.5], [41, 34, 4], [28, 25.5, 3.8], [37, 25.5, 3.8]]} /><Blob fill="#fff6ea" at={[[32.5, 36, 5]]} />
      <Eyes x={16.5} y={32} gap={3.2} size={1.5} /><Eyes x={32} y={31} gap={3.6} size={1.6} />{smile(16.5, 34.8)}{smile(32, 34.2)}
      <path d="M24 14.500C17.5 10 19 5 21.8 5c1.2 0 1.9.7 2.2 1.5.3-.8 1-1.5 2.2-1.500C29 5 30.5 10 24 14.500Z" fill="#e39a9a" />
    </>
  ),
  moonbell: (
    <>
      {stem("M23 45C22 32 21 16 28 9c3.5-3 8-2 9.5 2M22.6 30c-4-3-6-8-9-9.5", 2)}
      <Leaf x={23} y={43} turn={-42} size={1.5} fill="#93b7a5" /><Leaf x={23} y={43} turn={44} size={1.35} fill="#b2cdb8" />
      <circle cx="37" cy="17" r="8" fill="#d8c6e9" opacity=".5" /><circle cx="13" cy="26" r="6.5" fill="#d8c6e9" opacity=".5" />
      <path d="M37.5 11c4 1 5.5 6 6 10.5-2-1.2-3-1-4 .5-1.3-1.5-2.7-1.5-4 0-1-1.5-2.3-1.7-4-.5.5-4.5 2-9.5 6-10.5Z" fill="#a9b6ea" />
      <path d="M13.5 20.5c3 .8 4.2 4.5 4.5 8-1.5-1-2.3-.8-3 .4-1-1.2-2-1.2-3 0-.8-1.2-1.7-1.4-3-.4.4-3.5 1.5-7.2 4.5-8Z" fill="#bcb4ee" />
      <path d="M26 10.5c2.6.7 3.6 4 4 7-1.3-.9-2-.7-2.7.3-.9-1-1.7-1-2.6 0-.7-1-1.4-1.2-2.7-.3.3-3 1.4-6.3 4-7Z" fill="#c9c2f3" />
      <g fill="#fff8df"><circle cx="37.5" cy="22.5" r="1.4" /><circle cx="13.5" cy="29.5" r="1.2" /></g>
    </>
  ),
  sunflower: (
    <>
      {stem("M24 46C23 38 24 32 24 24", 2.6)}
      <Leaf x={24} y={41} turn={-58} size={1.5} /><Leaf x={24} y={37} turn={60} size={1.35} fill="#a8c69f" />
      <g transform="translate(24 17)">
        {ring(14, (angle) => <path key={angle} d="M0-6c-3-3-2.5-7.5 0-9 2.5 1.5 3 6 0 9Z" fill={(angle / 25.7) % 2 < 1 ? "#edbd6c" : "#f4d08a"} transform={`rotate(${angle})`} />)}
        <circle r="7" fill="#8b654f" /><circle r="4.6" fill="#6d4f40" />
        {ring(8, (angle) => <circle key={angle} cy="-5.7" r=".7" fill="#d9b48f" transform={`rotate(${angle})`} />)}
      </g>
    </>
  ),
  foxglove: (
    <>
      {stem("M24 46C23 34 25 18 24 4", 2.2)}
      <Leaf x={24} y={44} turn={-55} size={1.6} /><Leaf x={24} y={44} turn={55} size={1.5} fill="#a8c69f" />
      {([[0, 34, 1.15], [1, 29.5, 1.1], [0, 25, 1], [1, 20.5, 0.9], [0, 16, 0.78], [1, 12, 0.65], [0, 8.5, 0.5]] as const).map(([side, y, size]) => (
        <g key={y} transform={`translate(24 ${y}) scale(${(side ? -1 : 1) * size} ${size}) rotate(18)`}>
          <path d="M0-3c5-.8 9 .5 11 4.5-1 1.5-1.5 2.3-3 3.5C4 5.5.5 3 0-3Z" fill={side ? "#cf9cc0" : "#dba9c8"} /><path d="M11 1.5c-1.5 0-3 1.7-3 3.5 1.7-.5 3-2 3-3.5Z" fill="#fbe9ee" /><circle cx="7.5" cy="2.8" r=".6" fill="#a86a96" />
        </g>
      ))}
    </>
  ),
  poppy: (
    <>
      {stem("M22 46c1-10-1-16 1-24M23 36c5-1 9-5 11-12", 1.7)}
      <path d="M22 45c-6-2-9-6-9-11 2 2 3 2 4 1 0 3 5 5 5 10Z" fill="#7fa678" />
      <path d="M23 21C13 22 9 15 12 9c4-3 8-2 11 1 3-3 8-4 11-1 4 6-1 13-11 12Z" fill="#e58f7d" />
      <path d="M23 21c-5-1-7-6-5-11 2-1 4-.5 5 0 1-.5 3-1 5 0 2 5 0 10-5 11Z" fill="#f0aa97" />
      <circle cx="23" cy="16.5" r="2.8" fill="#5d5048" />{ring(7, (angle) => <circle key={angle} cx="23" cy="12.7" r=".7" fill="#5d5048" transform={`rotate(${angle} 23 16.5)`} />)}
      <path d="M34 25c-2.5-1-3-5 0-7 3 2 2.5 6 0 7Z" fill="#8fae88" /><path d="M34 18v4" stroke="#e58f7d" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  hydrangea: (
    <>
      <Ground y={43} />
      <path d="M24 44c-10 1-18-4-19-12 6-2 13 1 19 12ZM24 44c10 1 18-4 19-12-6-2-13 1-19 12Z" fill="#7fa678" /><path d="M24 44C16 40 13 34 15 28c5 2 9 8 9 16ZM24 44c8-4 11-10 9-16-5 2-9 8-9 16Z" fill="#a8c69f" />
      {([[14, 22, "#a5b8e6"], [34, 22, "#cbb8ea"], [24, 15, "#b7b7ea"]] as const).map(([x, y, fill]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="8.5" fill={fill} />
          {([[-4, -3], [2, -5], [5, 1], [-1, 1], [-5, 3], [2, 5]] as const).map(([dx, dy]) => <g key={`${dx}${dy}`} transform={`translate(${dx} ${dy})`} fill="#e6e6fb">{ring(4, (angle) => <circle key={angle} cy="-1.3" r="1.25" transform={`rotate(${angle})`} />)}<circle r=".7" fill="#f4d9a6" /></g>)}
        </g>
      ))}
    </>
  ),
  "lily-pads": (
    <>
      <ellipse cx="24" cy="30" rx="21" ry="12" fill="#a5d0d3" /><ellipse cx="24" cy="31" rx="17" ry="8.5" fill="#bfe0e0" />
      <path d="M15 33 5.5 31c1-4 5-6 10-6s10 2.5 10 6-4 6-9.5 6-8.5-1.5-9.7-3.5Z" fill="#7fa678" /><path d="m33 25-6 2.5c1.5 2 5 3 8.5 2.5s6-2.5 5.5-4.5-4-3.5-8-3-6 2-6 4Z" fill="#a8c69f" />
      <g transform="translate(17 27)">{([-60, 60, -32, 32, 0] as const).map((turn, i) => <path key={turn} d="M0 0c-3.5-3-3-8 0-10.5 3 2.5 3.5 7.5 0 10.5Z" fill={["#e8afaf", "#e8afaf", "#f1c4c2", "#f1c4c2", "#fbdedb"][i]} transform={`rotate(${turn})`} />)}<circle cy="-2" r="1.7" fill="#edbd6c" /></g>
    </>
  ),
  "round-tree": (
    <>
      <Ground /><path d="M21.5 27h5l1.5 15h-8Z" fill="#8b654f" /><path d="m24 31 6-6" stroke="#8b654f" strokeWidth="2.2" strokeLinecap="round" />
      <Blob fill="#668c70" at={[[24, 17, 12], [13.5, 22, 7.5], [34.5, 22, 7.5], [24, 25, 8]]} /><Blob fill="#8fb387" at={[[20, 13, 6.5], [31, 17, 5], [13, 20, 4]]} /><Blob fill="#b3d0a2" at={[[18, 10.5, 3], [29.5, 14.5, 2.2]]} />
    </>
  ),
  conifer: (
    <>
      <Ground /><path d="M22 36h4v7h-4Z" fill="#8b654f" />
      <path d="M24 3 33 17h-3l7 10h-3.5L41 38H7l7.5-11H11l7-10h-3Z" fill="#5f8a74" /><path d="M24 3 15 17h3l-7 10h3.5L7 38h9c1-14 3-24 8-35Z" fill="#7ea88c" />
    </>
  ),
  birch: (
    <>
      <Ground /><path d="M21.8 18h4.4l1 25h-6.4Z" fill="#f3ead9" /><path d="M21.5 25h2.5M24.5 30h2.3M21.2 35h2.5M24.5 39.5h2.5" stroke="#7b7068" strokeWidth="1.4" strokeLinecap="round" />
      <Blob fill="#e0b864" at={[[24, 13, 9.5], [15.5, 19, 6.5], [32.5, 19, 6.5], [24, 22, 6]]} /><Blob fill="#f1d48e" at={[[20.5, 10, 5], [31, 15, 3.6], [14.5, 17, 3]]} />
    </>
  ),
  bush: (
    <>
      <Ground /><Blob fill="#668c70" at={[[24, 27, 13], [12, 32, 8.5], [36, 32, 8.5], [24, 35, 8]]} /><Blob fill="#8fb387" at={[[19, 21, 6], [31, 25, 5], [11, 29, 4]]} />
      <g fill="#d98a9c">{([[16, 27], [24, 23], [30, 30], [22, 33], [36, 33], [11, 34], [33, 22]] as const).map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.9" />)}</g>
    </>
  ),
  fern: (
    <>
      <Ground />
      {([-58, -28, 4, 34, 62] as const).map((turn, i) => (
        <g key={turn} transform={`translate(24 42) rotate(${turn}) scale(${i === 2 ? 1 : 0.9})`}>
          <path d="M0 0C-1-12 0-24 2-33" stroke="#668c70" strokeWidth="1.3" fill="none" />
          {[6, 11, 16, 21, 26, 30].map((up) => <path key={up} d={`M0 ${-up}c${-8 + up * 0.18}-1 ${-9 + up * 0.2}-5 ${-9 + up * 0.2}-7 5 0 8 3 ${9 - up * 0.2} 7ZM0 ${-up}c${8 - up * 0.18}-1 ${9 - up * 0.2}-5 ${9 - up * 0.2}-7-5 0-8 3-${9 - up * 0.2} 7Z`} fill={i % 2 ? "#a8c69f" : "#7fa678"} />)}
        </g>
      ))}
    </>
  ),
  rock: (
    <>
      <Ground /><path d="M5 41c-1-9 3-19 11-24 5-3 13-1 17 4 6 5 10 13 10 20Z" fill="#9d90a3" /><path d="M5 41c-1-9 3-19 11-24 4-2.5 9-2 13 .5C22 22 20 32 21 41Z" fill="#bcb0ba" />
      <path d="M11 22c4-6 8-8 13-7 5 .5 9 4 11 8-3-1-4 1.5-6.5.5S25 26 22 24s-3.5 2-5.5.5S13 24 11 22Z" fill="#84ad78" /><path d="M14 19.5c3-3 6-4 10-3.5" stroke="#b3d0a2" strokeWidth="2" strokeLinecap="round" fill="none" />
      <Moss x={39} y={41} size={0.7} />
    </>
  ),
  "blossom-tree": (
    <>
      <Ground /><path d="M19 42c3-5 2-9-1-14l3-1 3 5 4-7 3 1c-4 6-4 11-1 16Z" fill="#8b654f" />
      <Blob fill="#dd9fa8" at={[[24, 16, 11.5], [12, 21, 8], [36, 21, 8], [24, 23, 7]]} /><Blob fill="#efbfc0" at={[[19, 12, 6.5], [31, 15, 6], [11, 19, 4.5], [37, 20, 3.5]]} /><Blob fill="#fbdedb" at={[[17.5, 9.5, 3], [30, 12.5, 2.6], [10.5, 17.5, 1.9]]} />
      <g fill="#f4d9a6"><circle cx="15" cy="31" r="1.3" /><circle cx="33" cy="32" r="1.3" /></g><path d="M15 28v2M33 28v3" stroke="#dcc3a8" strokeWidth=".7" />
      <g fill="#efbfc0"><ellipse cx="9" cy="37" rx="1.6" ry="1" /><ellipse cx="39" cy="35" rx="1.6" ry="1" /><ellipse cx="34" cy="40" rx="1.6" ry="1" /></g>
    </>
  ),
  cottage: (
    <>
      <Ground /><path d="M33 13V6h5v12Z" fill="#a99da5" /><path d="M35.5 4c-1-2 2-2.5 1-4.5" stroke="#dcd1cd" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M9 22h30v20H9Z" fill="#f3e3c9" /><path d="M9 22v20M39 22v20M9 31.5h30" stroke="#8b654f" strokeWidth="1.8" /><path d="M3.5 25 24 6l20.5 19-3 2.5L24 12 6.5 27.5Z" fill="#c9705f" /><path d="M24 12 9.5 24.8V28h29v-3.2Z" fill="#d98a78" /><path d="M15 21q3 1.8 6 0M27 21q3 1.8 6 0M21 16.5q3 1.8 6 0" stroke="#c9705f" strokeWidth="1.3" fill="none" />
      <path d="M20 42V33a4 4 0 0 1 8 0v9Z" fill="#668c70" /><circle cx="26" cy="37.5" r=".8" fill="#edbd6c" /><rect x="11.5" y="32.5" width="6" height="6" rx="1" fill="#fbdc93" /><rect x="30.5" y="32.5" width="6" height="6" rx="1" fill="#fbdc93" /><Moss x={11} y={24.5} size={0.5} />
    </>
  ),
  garden: (
    <>
      <path d="M5 33c6-4 32-4 38 0v7c-6 3-32 3-38 0Z" fill="#9a7460" /><path d="M8 35.5c8-2 24-2 32 0M9 39c8-1.5 22-1.5 30 0" stroke="#7d5c4d" strokeWidth="1.3" fill="none" />
      <g><ellipse cx="14" cy="32" rx="6" ry="5" fill="#e0985a" /><ellipse cx="14" cy="32" rx="2.5" ry="5" fill="#eeb07a" /><path d="M14 27.5c0-1.5.5-2.5 2-3" stroke="#668c70" strokeWidth="1.7" strokeLinecap="round" fill="none" /></g>
      <Blob fill="#8fb387" at={[[33, 31, 5.5]]} /><Blob fill="#b3d0a2" at={[[33, 30, 3.5]]} /><Blob fill="#8fb387" at={[[24, 35, 4]]} /><Blob fill="#b3d0a2" at={[[24, 34.5, 2.4]]} />
      <path d="M4 19h40M4 25h7M20 25h8M39 25h5" stroke="#c9a37e" strokeWidth="2.2" strokeLinecap="round" />{[7, 15.5, 24, 32.5, 41].map((x, i) => <path key={x} d={`M${x - 1.8} 29V${15 + (i % 2)}l1.8-2.5 1.8 2.5v14Z`} fill="#dcbb98" />)}
    </>
  ),
  bridge: (
    <>
      <path d="M2 38c10-4 34-4 44 0v5H2Z" fill="#a5d0d3" /><path d="M8 40c5-1 9 1 14 0M28 41c4-1 8 .5 12 0" stroke="#eefafa" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M3 34C12 22 36 22 45 34l-4 3C33 27 15 27 7 37Z" fill="#b98f6d" />{[10, 15, 20, 25, 30, 35].map((x) => <path key={x} d={`M${x + 1.5} ${30 - Math.sin(((x - 4) / 40) * 3.14) * 5}l.5 4`} stroke="#8b654f" strokeWidth="1.2" />)}
      <path d="M5 24C14 12 34 12 43 24" stroke="#8b654f" strokeWidth="2.4" strokeLinecap="round" fill="none" /><path d="M6 23v11M15.5 17v10M24 15.5v10M32.5 17v10M42 23v11" stroke="#8b654f" strokeWidth="1.9" strokeLinecap="round" />
    </>
  ),
  "path-lantern": (
    <>
      <Ground y={43} wide={12} /><circle cx="24" cy="17" r="12" fill="#fbe3a8" opacity=".5" /><path d="M22.7 25h2.6L26 43h-4Z" fill="#8b654f" /><path d="M18 12h12l-1.5 12h-9Z" fill="#fbe3a8" /><path d="M18 12h12l-1.5 12h-9ZM24 12v12" stroke="#8b654f" strokeWidth="1.4" fill="none" /><path d="M14.5 12.5 24 4l9.5 8.5Z" fill="#668c70" /><circle cx="24" cy="18.5" r="2.5" fill="#fff" /><Stone x={20} y={43} size={0.5} /><Moss x={29} y={43} size={0.5} />
    </>
  ),
  pond: (
    <>
      <path d="M4 28c1-9 11-14 22-13s18 6 18 14-9 13-21 13S3 37 4 28Z" fill="#a8c69f" /><path d="M8 28.5c1-7 9-10.5 18-10s14 4.5 14 10.5-7 10-17 10S7.5 35 8 28.5Z" fill="#8fc3cf" /><path d="M12 28c1-5 7-7 14-6.5s10 3 10 7-5 7-13 7S11.5 33 12 28Z" fill="#b4dbe0" />
      <ellipse cx="22" cy="28" rx="6" ry="2.6" stroke="#eefafa" strokeWidth="1.1" fill="none" /><ellipse cx="22" cy="28" rx="2.5" ry="1" stroke="#eefafa" strokeWidth="1" fill="none" /><ellipse cx="32" cy="32.5" rx="3.5" ry="1.8" fill="#7fa678" />
      <path d="M38 20V7M42 23V11M35 18l-1-8" stroke="#7fa678" strokeWidth="1.6" strokeLinecap="round" /><path d="M38 11V6M42 15v-4" stroke="#a5785c" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  stream: (
    <>
      <path d="M5 6h38v36H5Z" fill="#bcd4a4" opacity="0" /><path d="M31 3c5 4-1 8-7 11s-13 6-8 12 20 6 17 19H11c5-9-8-11-7-20S17 13 20 3Z" fill="#a8c69f" /><path d="M28.5 3c3 4-1 7-7 9.5S9 19 13 26s16 7 14 19H16c3-9-8-11-7.5-20S21 13 23 3Z" fill="#8fc3cf" />
      <path d="M25.5 6c0 4-4 5.5-8 8M12 21c0 6 6 8 10 12M23 38c.6 2 .4 3 0 5" stroke="#eefafa" strokeWidth="1.5" strokeLinecap="round" fill="none" /><Stone x={33} y={14} size={0.8} /><Stone x={8} y={35} size={0.7} tone="#b3a59f" /><Moss x={33} y={27} size={0.6} />
    </>
  ),
  waterfall: (
    <>
      <path d="M2 10c8-4 14-2 18 0v7c-3 3-3 8-6 10S3 24 2 18ZM46 10c-6-4-12-2-15 0v7c2 3 2 9 5 11s9-3 10-9Z" fill="#a298a6" /><path d="M2 10c8-4 14-3 18 0-2 3-6 2-9 4s-7 1-9 0ZM46 10c-6-4-12-3-15 0 1 3 5 2 7 4s6 1 8 0Z" fill="#84ad78" />
      <path d="M19 9c4-2 9-2 13 0l1 28c-4 4-11 4-15 0Z" fill="#8fc3cf" /><path d="M22 12v18M26 10v24M29.5 13v16" stroke="#eefafa" strokeWidth="1.7" strokeLinecap="round" />
      <g fill="#eefafa" opacity=".9"><circle cx="18" cy="39" r="4" /><circle cx="25" cy="41" r="5" /><circle cx="32" cy="39" r="4" /><circle cx="13" cy="43" r="2" /><circle cx="38" cy="43" r="2.2" /></g>
    </>
  ),
  door: (
    <>
      <path d="M3 44c2-14 8-18 10-34 3-4 18-4 22 0 2 16 8 20 10 34Z" fill="#8b654f" /><path d="M8 44c2-9 6-14 8-24M40 44c-2-9-6-14-8-24M12 12c-1 9-4 14-6 22" stroke="#7a5846" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <circle cx="24" cy="29" r="14" fill="#fbe3a8" opacity=".25" /><path d="M16 42V28a8 8 0 0 1 16 0v14Z" fill="#7a5846" /><path d="M17.5 42V28a6.5 6.5 0 0 1 13 0v14Z" fill="#b9a8d9" /><path d="M21.5 42V22.5M26.5 42V22.5" stroke="#9f8cc6" strokeWidth="1" />
      <circle cx="24" cy="28" r="3" fill="#fbe3a8" /><path d="M24 25v6M21 28h6" stroke="#8b654f" strokeWidth=".9" /><circle cx="28.5" cy="35" r=".9" fill="#edbd6c" /><rect x="14" y="41.5" width="20" height="3" rx="1.5" fill="#cabfc3" /><Moss x={10} y={43} size={0.7} /><Toadstool x={38} y={40} size={0.45} />
    </>
  ),
  ring: (
    <>
      <ellipse cx="24" cy="29" rx="21" ry="13" fill="#a8c69f" /><ellipse cx="24" cy="29" rx="13" ry="7.5" fill="#e6daf5" opacity=".75" /><ellipse cx="24" cy="29" rx="6.5" ry="3.5" fill="#fff" opacity=".6" />
      {([[24, 18], [13.5, 20], [34.5, 20], [7.5, 26], [40.5, 26], [10.5, 32], [37.5, 32], [18.5, 37], [29.5, 37]] as const).map(([x, y]) => <Glowcap key={x} x={x} y={y} size={0.43} />)}
    </>
  ),
  spring: (
    <>
      <path d="M4 30C6 14 42 14 44 30c0 9-10 13-20 13S4 39 4 30Z" fill="#a8c69f" /><path d="M18 27c3-2 9-2 12 0 2 5-3 7 0 17H18c3-9-3-11 0-17Z" fill="#8fc3cf" /><path d="M24 29c-1 5 1 8 0 13" stroke="#eefafa" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <Stone x={13} y={27} size={1.35} /><Stone x={35} y={27} size={1.3} tone="#b3a59f" /><Stone x={24} y={20} size={1.5} tone="#a298ac" /><Moss x={24} y={14} size={0.8} /><path d="M10 7c5 1 6 6 11 7M38 8c-4 0-6 4-9 6" stroke="#8b654f" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  rain: (
    <>
      <path d="M12 25a7.5 7.5 0 0 1 0-15 10.5 10.5 0 0 1 20-2 8.5 8.5 0 1 1 3 17Z" fill="#a9b6c6" /><path d="M12 25a7.5 7.5 0 0 1 0-15 10.5 10.5 0 0 1 14-6c-6 3-10 10-9 21Z" fill="#c7d0da" />
      <path d="m13 30-2 5M21 30l-2 5M29 30l-2 5M37 30l-2 5M17 38l-1.5 4M25 38l-1.5 4M33 38l-1.5 4" stroke="#7fb0c4" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  seasons: (
    <>
      <path d="M24 24V4A20 20 0 0 1 44 24Z" fill="#fbdedb" /><path d="M24 24h20A20 20 0 0 1 24 44Z" fill="#f4d9a6" /><path d="M24 24v20A20 20 0 0 1 4 24Z" fill="#e6b38c" /><path d="M24 24H4A20 20 0 0 1 24 4Z" fill="#d5e0ea" />
      <g transform="translate(33 15)">{ring(5, (angle) => <circle key={angle} cy="-2.8" r="2.1" fill="#e8afaf" transform={`rotate(${angle})`} />)}<circle r="1.5" fill="#edbd6c" /></g><circle cx="33" cy="33" r="4" fill="#edbd6c" />{ring(8, (angle) => <path key={angle} d="M33 27.5v-1.8" stroke="#edbd6c" strokeWidth="1.5" strokeLinecap="round" transform={`rotate(${angle} 33 33)`} />)}
      <Leaf x={17} y={39} turn={-35} size={0.95} fill="#c9764f" /><g transform="translate(15 15)">{ring(6, (angle) => <path key={angle} d="M0 0v-5.5M0-3.5l1.5-1.3M0-3.5l-1.5-1.3" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${angle})`} />)}</g>
      <circle cx="24" cy="24" r="20" fill="none" stroke="#dcc3a8" strokeWidth="1.3" /><path d="M24 4v40M4 24h40" stroke="#f8ecdd" strokeWidth="1.5" />
    </>
  ),
  mystery: (
    <>
      <path d="M24 42c-1-8 0-13 0-19" stroke="#c4ae98" strokeWidth="1.8" strokeLinecap="round" fill="none" /><path d="M24 37c-6 0-10-3-11-8 6 0 10 3 11 8ZM24 34c5-1 9-4 9-9-5 1-9 4-9 9Z" fill="#dcc7af" /><path d="M24 23c-5-2-7-7-4-12 1.5-2.5 3-3.5 4-6 1 2.5 2.5 3.5 4 6 3 5 1 10-4 12Z" fill="#e3d0b9" />
      <g fill="#c4ae98"><circle cx="36" cy="13" r="1.2" /><circle cx="11" cy="17" r="1" /><circle cx="38" cy="30" r=".9" /></g>
    </>
  ),
};

const isOwn = (id: PictureId): id is OwnPicture => Object.hasOwn(DRAWINGS, id);
const drawingOf = (id: PictureId): ReactNode => (isOwn(id) ? DRAWINGS[id] : ITEM_ART[id]);

const BACKDROPS = {
  night: (
    <>
      <circle cx="30" cy="30" r="29" fill="#56628a" /><circle cx="30" cy="30" r="23" fill="#6b76a0" /><circle cx="30" cy="32" r="16" fill="#d8c6e9" opacity=".35" />
      <g fill="#fbf1e0"><circle cx="12" cy="20" r="1" /><circle cx="20" cy="8" r="1.3" /><circle cx="50" cy="24" r="1" /><circle cx="46" cy="13" r="1.2" /><circle cx="9" cy="35" r=".8" /></g><path d="M41 6a6 6 0 1 0 5 8.5A5.5 5.5 0 0 1 41 6Z" fill="#f4d9a6" />
    </>
  ),
  rain: (
    <>
      <circle cx="30" cy="30" r="29" fill="#b9c8d2" /><circle cx="30" cy="32" r="22" fill="#cfdade" /><path d="m14 10-2 6M26 4l-2 6M40 6l-2 6M51 16l-2 6M8 28l-2 6M54 32l-2 6M20 18l-1.5 4.5M46 24l-1.5 4.5" stroke="#7fa4b8" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
} as const;

/** The drawing of an entry. One that has not been found is only a silhouette. */
export function EntryArt({ picture: { of, scene }, isHidden = false, className = "size-14" }: { picture: Picture; isHidden?: boolean; className?: string }) {
  const style = `${className} ${isHidden && of !== "mystery" ? "silhouette" : ""}`;
  if (!scene) return <svg viewBox="0 0 48 48" className={style} aria-hidden="true">{drawingOf(of)}</svg>;
  return (
    <svg viewBox="0 0 60 60" className={style} aria-hidden="true">
      {BACKDROPS[scene]}
      <g transform="translate(10 11) scale(.84)">{drawingOf(of)}</g>
    </svg>
  );
}

const at = (id: PictureId, x: number, y: number, size: number) => <g transform={`translate(${x} ${y}) scale(${size})`}>{drawingOf(id)}</g>;

/** Drawings that milestones add to the first pages. Whatever the player has not found is left out of them. */
export const ILLUSTRATIONS: Record<Extract<Reward, { type: "illustration" }>["id"], (isKnown: (plant: SpeciesId) => boolean) => ReactNode> = {
  "island-map": () => (
    <svg viewBox="0 0 220 140" className="w-full" role="img" aria-label="A drawing of the island from above">
      <path d="M22 72C20 36 62 14 112 14s90 20 88 56-46 54-92 54S24 106 22 72Z" fill="#cfe0ba" /><path d="M22 72C20 36 62 14 112 14s90 20 88 56-46 54-92 54S24 106 22 72Z" fill="none" stroke="#8fae88" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
      <path d="M142 38c-8 14-30 14-36 26s6 18 24 20 26 14 36 34" stroke="#a5d0d3" strokeWidth="7" strokeLinecap="round" fill="none" /><ellipse cx="124" cy="83" rx="23" ry="13" fill="#a5d0d3" /><ellipse cx="124" cy="83" rx="16" ry="8" fill="#c4e2e3" />
      <path d="M66 84c14 14 28 22 44 24M72 76c12-10 26-14 36-14s26-8 36-20" stroke="#efdac2" strokeWidth="4" strokeDasharray="4 4" strokeLinecap="round" fill="none" />
      {at("blossom-tree", 128, 8, 0.86)}{at("cottage", 44, 42, 0.88)}{at("bridge", 97, 46, 0.42)}{at("fern", 106, 22, 0.32)}{at("conifer", 28, 60, 0.5)}{at("conifer", 84, 16, 0.5)}{at("round-tree", 60, 18, 0.56)}{at("birch", 168, 54, 0.56)}{at("lily-pads", 116, 74, 0.36)}{at("path-lantern", 84, 82, 0.36)}{at("rock", 160, 88, 0.4)}{at("fern", 38, 90, 0.34)}{at("poppy", 72, 100, 0.34)}{at("sunflower", 92, 100, 0.36)}
      <g transform="translate(198 118)" stroke="#a9968a" strokeWidth="1.5" strokeLinecap="round" fill="none"><path d="M0-12v24M-12 0h24" /><path d="m-3-8 3-4 3 4" /></g>
    </svg>
  ),
  "pressed-flowers": (isKnown) => (
    <svg viewBox="0 0 220 120" className="w-full" role="img" aria-label="Pressed flowers from the island">
      {(["moonbell", "poppy", "sunflower", "foxglove", "hydrangea"] as const).map((plant, i) => (
        <g key={plant} transform={`rotate(${[-6, 4, -2, 6, -4][i]} ${28 + i * 41} 60)`}>
          <g opacity=".9">{isKnown(plant) && at(plant, 4 + i * 41, 16 + (i % 2) * 8, 1.05)}</g><rect x={18 + i * 41} y={58 + (i % 2) * 8} width="21" height="6" rx="1" fill="#f4d9a6" opacity=".8" />
        </g>
      ))}
    </svg>
  ),
  neighbours: () => (
    <svg viewBox="0 0 220 110" className="w-full" role="img" aria-label="A Mossling, a Lumi, a Puffkin and a Dewdrop, side by side">
      <path d="M4 88c40-14 172-14 212 0v18H4Z" fill="#cfe0ba" />{at("round-tree", 4, 10, 1.1)}{at("blossom-tree", 160, 2, 1.2)}{at("mossling", 40, 42, 1)}{at("puffkin", 84, 38, 1.1)}{at("dewdrop", 134, 48, 0.88)}{at("lumi", 114, 4, 0.8)}<Daisy x={30} y={96} size={0.7} /><Tulip x={190} y={94} size={0.6} /><Lavender x={16} y={88} size={0.6} /><Bell x={206} y={90} size={0.8} />
    </svg>
  ),
};
