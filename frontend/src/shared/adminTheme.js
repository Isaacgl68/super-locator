import { createDarkTheme, createLightTheme } from '@fluentui/react-components';

// Drafting blue: the ink of a floor plan. 80 = buttons, selection, links.
const blueprint = {
  10: '#04111a', 20: '#081f2e', 30: '#0c2c41', 40: '#103850', 50: '#134462', 60: '#174f72', 70: '#1a5a82', 80: '#1f6692',
  90: '#3a7ba4', 100: '#558fb5', 110: '#70a3c5', 120: '#8bb7d4', 130: '#a6cae1', 140: '#c0dcec', 150: '#daebf5', 160: '#eff6fa',
};

const shared = {
  // The Hebrew face has the same design, for the names of the Hebrew database.
  fontFamilyBase: "'IBM Plex Sans Variable', 'IBM Plex Sans Hebrew', 'Segoe UI', Arial, sans-serif",
  borderRadiusLarge: '4px',
  borderRadiusXLarge: '6px',
};

/** The admin app's Fluent theme: white sheets on cool grays, one restrained blue. */
export const adminTheme = {
  ...createLightTheme(blueprint),
  ...shared,
  colorNeutralForeground1: '#17222c',
  colorNeutralForeground2: '#3b4955',
  colorNeutralForeground3: '#5a6874',
  colorNeutralForeground4: '#66737e', // placeholders
  colorNeutralBackground1Hover: '#f4f7f9',
  colorNeutralBackground2: '#f4f6f8',
  colorNeutralBackground3: '#edf0f3',
  colorNeutralBackground3Hover: '#e5e9ed',
  colorSubtleBackgroundHover: '#edf1f4',
  colorSubtleBackgroundPressed: '#dfe5ea',
  colorSubtleBackgroundSelected: '#e4eaef',
  colorNeutralStroke1: '#c2cbd3',
  colorNeutralStroke1Hover: '#a5b1bb',
  colorNeutralStroke2: '#dce2e7',
  colorNeutralStrokeAccessible: '#66737e',
};

/** The app's dark frame (sidebar, floor editor top bar): put it in a nested FluentProvider, so the controls in it fit. */
export const adminFrameTheme = {
  ...createDarkTheme(blueprint),
  ...shared,
  colorNeutralForeground1: '#ffffff',
  colorNeutralForeground2: '#c3cdd6',
  colorNeutralForeground3: '#95a3af',
  colorNeutralBackground1: '#17222c',
  colorSubtleBackgroundHover: '#22303c',
  colorSubtleBackgroundPressed: '#1c2833',
  colorSubtleBackgroundSelected: '#2c3c4a',
  colorNeutralStroke1: '#4a5a68',
  colorNeutralStroke2: '#2c3a46',
};
