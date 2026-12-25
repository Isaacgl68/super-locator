import { C } from './palette.js';

const CURLS = [[56, 82, 14], [60, 64, 15], [76, 52, 15], [94, 47, 15], [112, 48, 15], [128, 55, 15], [141, 68, 14], [144, 84, 12]];

/** 'Shimi on the Shelf', the helper who finds the shelf: a can on his head, holding on to the shelf. Decorative. */
export default function Shimi({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 220" aria-hidden="true">
      <path d="M22 222c0-38 34-54 78-54s78 16 78 54z" fill={C.white} stroke={C.ink} strokeWidth="4" />
      <path d="M66 172l8 50h52l8-50c-20 10-48 10-68 0z" fill={C.blue} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="M84 144h32v28c-4 12-28 12-32 0z" fill={C.tanShade} />
      <circle cx="50" cy="108" r="11" fill={C.tan} stroke={C.ink} strokeWidth="4" />
      <circle cx="150" cy="108" r="11" fill={C.tan} stroke={C.ink} strokeWidth="4" />
      {CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r + 2} fill={C.ink} />)}
      <path d="M54 102c0-32 20-46 46-46s46 14 46 46-18 60-46 60-46-28-46-60z" fill={C.tan} stroke={C.ink} strokeWidth="4" />
      {CURLS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r - 2} fill={C.brown} />)}
      <path d="M55 112c4 8 14 12 22 8 8-6 38-6 46 0 8 4 18 0 22-8 0 34-18 52-45 52s-45-18-45-52z" fill={C.brown} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M76 130c14 5 34 5 48 0-1 16-12 22-24 22s-23-6-24-22z" fill={C.white} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M96 133h7v8h-7z" fill={C.ink} />
      <circle cx="82" cy="95" r="12" fill={C.white} stroke={C.ink} strokeWidth="3" />
      <circle cx="118" cy="95" r="12" fill={C.white} stroke={C.ink} strokeWidth="3" />
      <circle cx="84" cy="89" r="5.5" fill={C.ink} />
      <circle cx="116" cy="89" r="5.5" fill={C.ink} />
      <path d="M100 98c8 6 9 16 0 17-5 0-8-2-9-5" fill={C.tan} stroke={C.ink} strokeWidth="3.5" strokeLinecap="round" />
      <g transform="rotate(-7 100 24)" stroke={C.ink} strokeWidth="3.5">
        <path d="M80 6v34c0 5 40 5 40 0V6z" fill={C.tomato} />
        <path d="M80 16v13c8 4 32 4 40 0V16c-8 4-32 4-40 0z" fill={C.yellow} strokeWidth="2.5" />
        <ellipse cx="100" cy="6" rx="20" ry="4.5" fill={C.grey} />
      </g>
      <g fill={C.tan} stroke={C.ink} strokeWidth="3.5">
        {[14, 27, 40, 146, 159, 172].map((x) => <rect key={x} x={x} y="196" width="14" height="30" rx="7" />)}
      </g>
    </svg>
  );
}
