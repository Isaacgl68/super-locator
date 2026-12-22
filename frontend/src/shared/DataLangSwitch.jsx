import React from 'react';
import SegmentedToggle from './SegmentedToggle.jsx';
import { dataLang, switchDataLang } from './dataLang.js';

// Drawn as SVG: Windows has no flag emojis.
const flagProps = { width: 21, height: 15, viewBox: '0 0 21 15', 'aria-hidden': true };
const STRIPES = [0, 2, 4, 6, 8, 10, 12];

const UsFlag = () => (
  <svg {...flagProps}>
    <rect width="21" height="15" fill="#fff" />
    {STRIPES.map((i) => <rect key={i} y={(i * 15) / 13} width="21" height={15 / 13} fill="#b22234" />)}
    <rect width="9" height={(7 * 15) / 13} fill="#3c3b6e" />
    {[1.5, 4, 6.5].map((y) => [1.5, 3.5, 5.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.5" fill="#fff" />))}
    <rect x="0.25" y="0.25" width="20.5" height="14.5" fill="none" stroke="#0003" strokeWidth="0.5" />
  </svg>
);

const IsraelFlag = () => (
  <svg {...flagProps}>
    <rect width="21" height="15" fill="#fff" />
    <rect y="1.5" width="21" height="2.2" fill="#0038b8" />
    <rect y="11.3" width="21" height="2.2" fill="#0038b8" />
    <path d="M10.5 4.7 L12.9 8.9 H8.1 Z M10.5 10.3 L8.1 6.1 H12.9 Z" fill="none" stroke="#0038b8" strokeWidth="0.6" />
    <rect x="0.25" y="0.25" width="20.5" height="14.5" fill="none" stroke="#0003" strokeWidth="0.5" />
  </svg>
);

const OPTIONS = [
  { value: 'en', label: 'English data', icon: <UsFlag /> },
  { value: 'he', label: 'Hebrew data', icon: <IsraelFlag /> },
];

/**
 * Flags that switch the database (English / Hebrew data); the page reloads.
 * @param {() => boolean} [confirmLeave] asked before switching; false = stay (e.g. unsaved changes)
 */
const DataLangSwitch = ({ confirmLeave }) => (
  <SegmentedToggle
    iconOnly
    label="Data language"
    options={OPTIONS}
    value={dataLang}
    onChange={(lang) => {
      if (lang !== dataLang && (!confirmLeave || confirmLeave())) switchDataLang(lang);
    }}
  />
);

export default DataLangSwitch;
