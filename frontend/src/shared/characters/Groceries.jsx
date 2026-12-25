import { C } from './palette.js';

const box = { stroke: C.ink, strokeWidth: 3.5, strokeLinejoin: 'round' };

/** The pickle jar everybody is looking for, with a pickle that looks back. Decorative, like the rest of the groceries. */
export function PickleJar({ className }) {
  return (
    <svg className={className} viewBox="0 0 90 130" aria-hidden="true">
      <path d="M10 34c0-8 6-10 12-12h46c6 2 12 4 12 12v82c0 8-4 12-10 12H20c-6 0-10-4-10-12z" fill={C.glass} {...box} />
      <g {...box} strokeWidth="3">
        <rect x="17" y="46" width="18" height="70" rx="9" fill={C.pickleDark} />
        <rect x="56" y="52" width="18" height="66" rx="9" fill={C.pickleDark} />
        <rect x="32" y="38" width="27" height="82" rx="13.5" fill={C.pickle} />
      </g>
      <circle cx="40" cy="60" r="6" fill={C.white} stroke={C.ink} strokeWidth="2" />
      <circle cx="52" cy="60" r="6" fill={C.white} stroke={C.ink} strokeWidth="2" />
      <circle cx="42" cy="61" r="2.7" fill={C.ink} />
      <circle cx="54" cy="61" r="2.7" fill={C.ink} />
      <path d="M41 73c3 3 7 3 10 0" fill="none" stroke={C.ink} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M39 84h.1M51 90h.1M42 102h.1M51 109h.1" stroke={C.pickleDark} strokeWidth="5" strokeLinecap="round" />
      <rect x="15" y="4" width="60" height="19" rx="4" fill={C.tomato} {...box} />
      <path d="M27 5v17M39 5v17M51 5v17M63 5v17" stroke={C.ink} strokeWidth="2" />
    </svg>
  );
}

export function Milk({ className }) {
  return (
    <svg className={className} viewBox="0 0 80 140" aria-hidden="true">
      <path d="M8 48l16-28h32l16 28v90H8z" fill={C.white} {...box} />
      <rect x="22" y="4" width="36" height="17" rx="2" fill={C.blue} {...box} />
      <path d="M8 48h64M10 88c14-12 22 10 34 0s18-6 28 0v48H10z" fill={C.blue} {...box} />
    </svg>
  );
}

export function Cereal({ className }) {
  return (
    <svg className={className} viewBox="0 0 100 150" aria-hidden="true">
      <path d="M6 12h70v136H6z" fill={C.tomato} {...box} />
      <path d="M76 12l18 8v128H76z" fill={C.tomatoDark} {...box} />
      <circle cx="41" cy="58" r="24" fill={C.white} {...box} />
      <g fill="none" stroke={C.yellow} strokeWidth="6">
        <circle cx="34" cy="53" r="6" /><circle cx="49" cy="58" r="6" /><circle cx="36" cy="68" r="6" />
      </g>
      <path d="M18 104h46M18 118h34" stroke={C.white} strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

export function Can({ className }) {
  return (
    <svg className={className} viewBox="0 0 74 94" aria-hidden="true">
      <path d="M5 11v74c0 10 64 10 64 0V11z" fill={C.grey} {...box} />
      <path d="M5 25c12 7 52 7 64 0v47c-12 7-52 7-64 0z" fill={C.pink} {...box} />
      <ellipse cx="37" cy="11" rx="32" ry="7" fill={C.white} {...box} />
      <path d="M22 52c8-14 22-12 30 0-8 12-22 14-30 0zM52 52l9-8v16z" fill={C.white} stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}
