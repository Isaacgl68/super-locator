import { createLightTheme } from '@fluentui/react-components';
import { C } from './characters/palette.js';

/** Poster font of the user app's headlines, names and shelf labels (Hebrew + Latin; loaded in apps/user/main.jsx). */
export const DISPLAY_FONT = "'Karantina', 'Arial Narrow', sans-serif";

const pickle = {
  10: '#061a0c', 20: '#0b2a15', 30: '#10391d', 40: '#154825', 50: '#1a572d', 60: '#1f6535', 70: '#22703a', 80: C.green,
  90: '#4a934f', 100: '#67a565', 110: '#83b77d', 120: '#9ec896', 130: '#b8d9b0', 140: '#d0e8ca', 150: '#e4f2e0', 160: '#f3faf1',
};

/** The user app's Fluent theme (the admin app keeps Fluent's own). */
export const userTheme = {
  ...createLightTheme(pickle),
  fontFamilyBase: "'Assistant Variable', 'Segoe UI', Arial, sans-serif",
  fontSizeBase200: '13px',
  fontSizeBase300: '16px',
  lineHeightBase300: '23px',
  fontSizeBase400: '18px',
  lineHeightBase400: '25px',
  borderRadiusMedium: '8px',
  borderRadiusXLarge: '16px',
  colorNeutralForeground1: C.ink,
  colorNeutralForeground2: '#2c4233',
  colorNeutralForeground3: '#506457',
  colorNeutralForeground4: '#5f7266', // placeholders
  colorNeutralBackground3: '#eef5ec',
  colorNeutralStroke1: '#a9bbae',
  colorNeutralStroke2: '#d5e0d7',
};
