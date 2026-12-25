import { C } from './palette.js';

/** Grandpa Gabriel, who searches the old way: flat cap, moustache and a magnifying glass. Decorative. */
export default function Gabriel({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 220" aria-hidden="true">
      <path d="M20 222c0-38 36-54 80-54s80 16 80 54z" fill={C.wine} stroke={C.ink} strokeWidth="4" />
      <path d="M76 170l24 48 24-48z" fill={C.white} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="M100 184l-14-9v18zM100 184l14-9v18z" fill={C.yellow} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M46 88c-16 4-16 40 2 44zM154 88c16 4 16 40-2 44z" fill={C.grey} stroke={C.ink} strokeWidth="3" />
      <circle cx="49" cy="114" r="12" fill={C.rose} stroke={C.ink} strokeWidth="4" />
      <circle cx="151" cy="114" r="12" fill={C.rose} stroke={C.ink} strokeWidth="4" />
      <path d="M52 104c0-36 22-50 48-50s48 14 48 50-18 66-48 66-48-30-48-66z" fill={C.rose} stroke={C.ink} strokeWidth="4" />
      <path d="M42 74c0-34 28-52 62-52 30 0 52 16 52 42 0 6-2 12-4 14-30-12-70-12-98 2-6 2-12 0-12-6z" fill={C.green} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="M54 80c28-14 68-14 98-2 8 4 14 8 16 14-34-10-80-10-122 0-4-4 2-10 8-12z" fill={C.pickle} stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="102" cy="22" r="5" fill={C.pickle} stroke={C.ink} strokeWidth="3" />
      <path d="M62 101c5-7 17-8 23-2" fill="none" stroke={C.white} strokeWidth="8" strokeLinecap="round" />
      <circle cx="75" cy="114" r="10" fill={C.white} stroke={C.ink} strokeWidth="3" />
      <circle cx="77" cy="115" r="4.5" fill={C.ink} />
      <path d="M100 108c14 8 15 24 1 25-7 0-11-3-11-8" fill={C.skinShade} stroke={C.ink} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M100 134c-10-9-30-7-46 9 8 1 9 4 8 9 16 4 32 0 38-9 6 9 22 13 38 9-1-5 0-8 8-9-16-16-36-18-46-9z" fill={C.white} stroke={C.ink} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M91 156c6 4 12 4 18 0" fill="none" stroke={C.ink} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M149 137l19 38" stroke={C.ink} strokeWidth="14" strokeLinecap="round" />
      <path d="M150 139l17 34" stroke={C.yellow} strokeWidth="7" strokeLinecap="round" />
      <circle cx="136" cy="112" r="28" fill={C.white} stroke={C.ink} strokeWidth="11" />
      <circle cx="136" cy="112" r="28" fill="none" stroke={C.yellow} strokeWidth="5" />
      <circle cx="133" cy="114" r="13" fill={C.green} stroke={C.ink} strokeWidth="3" />
      <circle cx="133" cy="114" r="6" fill={C.ink} />
      <circle cx="138" cy="108" r="3.5" fill={C.white} />
      <path d="M154 184c4-12 28-14 32-2 3 9-2 20-14 21-12 0-20-8-18-19z" fill={C.rose} stroke={C.ink} strokeWidth="4" />
      <path d="M156 186h20M157 193h18" stroke={C.ink} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
