import { useId } from 'react';
import { C } from './palette.js';

// x and width of the hair's stripes
const STRIPES = [[30, 7], [41, 3], [48, 9], [61, 3], [67, 5], [77, 9], [90, 3], [96, 7], [107, 3], [113, 9], [126, 4], [134, 7], [145, 3], [151, 8], [163, 4]];

/** 'Bar Code', the helper who finds a store: her hair is a bar code. Decorative (hidden from screen readers). */
export default function BarCode({ className }) {
  const id = useId().replace(/[^\w]/g, '');
  const stripes = (clip) => (
    <g clipPath={`url(#${id}${clip})`}>
      <rect width="200" height="220" fill={C.white} />
      {STRIPES.map(([x, w]) => <rect key={x} x={x} width={w} height="220" fill={C.ink} />)}
    </g>
  );
  const hair = 'M34 98C34 40 64 16 100 16s66 24 66 82l4 58c-14 10-30 8-36-4H66c-6 12-22 14-36 4z';
  const fringe = 'M52 98C48 52 74 34 100 34s52 18 48 64c-2-12-6-18-14-18H66c-8 0-12 6-14 18z';
  return (
    <svg className={className} viewBox="0 0 200 220" aria-hidden="true">
      <defs>
        <clipPath id={`${id}hair`}><path d={hair} /></clipPath>
        <clipPath id={`${id}fringe`}><path d={fringe} /></clipPath>
      </defs>
      {stripes('hair')}
      <path d={hair} fill="none" stroke={C.ink} strokeWidth="4" />
      <path d="M24 222c0-36 34-52 76-52s76 16 76 52z" fill={C.pink} stroke={C.ink} strokeWidth="4" />
      <path d="M84 140h32v32c-4 14-28 14-32 0z" fill={C.skinShade} />
      <path d="M54 100c0-34 20-52 46-52s46 18 46 52-20 56-46 56-46-22-46-56z" fill={C.skin} stroke={C.ink} strokeWidth="4" />
      {stripes('fringe')}
      <path d={fringe} fill="none" stroke={C.ink} strokeWidth="4" />
      <circle cx="68" cy="128" r="7" fill={C.pink} opacity="0.7" />
      <circle cx="132" cy="128" r="7" fill={C.pink} opacity="0.7" />
      <path d="M96 106h8" stroke={C.tomato} strokeWidth="6" />
      <circle cx="79" cy="106" r="17" fill={C.white} stroke={C.tomato} strokeWidth="6" />
      <circle cx="121" cy="106" r="17" fill={C.white} stroke={C.tomato} strokeWidth="6" />
      <circle cx="83" cy="107" r="7" fill={C.ink} />
      <circle cx="125" cy="107" r="7" fill={C.ink} />
      <circle cx="85" cy="104" r="2.5" fill={C.white} />
      <circle cx="127" cy="104" r="2.5" fill={C.white} />
      <path d="M82 131c10 5 26 5 36 0-2 14-10 19-18 19s-16-5-18-19z" fill={C.tomatoDark} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M86 133c9 3 19 3 28 0l-2 5c-7 2-17 2-24 0z" fill={C.white} />
      <g fill={C.yellow} stroke={C.ink} strokeWidth="3" strokeLinejoin="round">
        <path d="M50 132l9 8v18H41v-18z" />
        <path d="M150 132l9 8v18h-18v-18z" />
      </g>
      <rect x="120" y="190" width="38" height="20" rx="3" fill={C.white} stroke={C.ink} strokeWidth="3" />
      <path d="M127 195v10M132 195v10M136 195v10M142 195v10M146 195v10M151 195v10" stroke={C.ink} strokeWidth="2" />
    </svg>
  );
}
