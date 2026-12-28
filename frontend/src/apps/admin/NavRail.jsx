import React from 'react';
import { FluentProvider, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  BuildingMultipleFilled,
  BuildingMultipleRegular,
  BuildingShopFilled,
  BuildingShopRegular,
  OpenRegular,
  TagMultipleFilled,
  TagMultipleRegular,
  bundleIcon,
} from '@fluentui/react-icons';
import DataLangSwitch from '../../shared/DataLangSwitch.jsx';
import { adminFrameTheme } from '../../shared/adminTheme.js';
import Wordmark from './Wordmark.jsx';

const StoresIcon = bundleIcon(BuildingShopFilled, BuildingShopRegular);
const ChainsIcon = bundleIcon(BuildingMultipleFilled, BuildingMultipleRegular);
const CategoriesIcon = bundleIcon(TagMultipleFilled, TagMultipleRegular);

/** The admin sections, top to bottom. */
const NAV_ITEMS = [
  { id: 'stores', label: 'Stores', Icon: StoresIcon },
  { id: 'chains', label: 'Chains', Icon: ChainsIcon },
  { id: 'categories', label: 'Categories', Icon: CategoriesIcon },
];

const NARROW = '@media (max-width: 1100px)'; // a narrow rail: the labels go under the icons

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '216px',
    flexShrink: 0,
    boxSizing: 'border-box',
    backgroundColor: tokens.colorNeutralBackground1,
    [NARROW]: { width: '76px' },
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    height: '56px',
    flexShrink: 0,
    paddingInline: '20px',
    [NARROW]: { paddingInline: 0, justifyContent: 'center' },
  },
  nav: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalS,
    [NARROW]: { paddingInline: tokens.spacingHorizontalXS },
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '36px',
    paddingInline: tokens.spacingHorizontalM,
    border: 'none',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground2,
    cursor: 'pointer',
    textDecorationLine: 'none',
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase300,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover, color: tokens.colorNeutralForeground1 },
    ':active': { backgroundColor: tokens.colorSubtleBackgroundPressed },
    ':focus-visible': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
    [NARROW]: {
      flexDirection: 'column',
      justifyContent: 'center',
      rowGap: '2px',
      height: '52px',
      paddingInline: 0,
      fontSize: tokens.fontSizeBase200,
    },
  },
  selected: {
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    backgroundColor: tokens.colorSubtleBackgroundSelected,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundSelected },
  },
  icon: { fontSize: '20px', flexShrink: 0 },
  links: {
    display: 'flex',
    flexDirection: 'column',
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalS,
    [NARROW]: { paddingInline: tokens.spacingHorizontalXS },
  },
  foot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: tokens.spacingVerticalM,
    paddingInline: '20px',
    borderTopWidth: tokens.strokeWidthThin,
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorNeutralStroke2,
    [NARROW]: { paddingInline: 0, justifyContent: 'center' },
  },
  footLabel: { color: tokens.colorNeutralForeground3, [NARROW]: { display: 'none' } },
});

/**
 * Admin sidebar of the list pages: the app's name, the sections, a link to the user app and the data language.
 * @param {string} selected id of the current section (NAV_ITEMS)
 * @param {(id: string) => void} onSelect
 */
const NavRail = ({ selected, onSelect }) => {
  const styles = useStyles();
  return (
    <FluentProvider theme={adminFrameTheme} className={styles.root}>
      <div className={styles.brand}><Wordmark /></div>
      <nav className={styles.nav} aria-label="Admin sections">
        {NAV_ITEMS.map(({ id, label, ...item }) => {
          const Icon = item.Icon;
          const isSelected = id === selected;
          return (
            <button
              key={id}
              type="button"
              className={mergeClasses(styles.item, isSelected && styles.selected)}
              aria-current={isSelected ? 'page' : undefined}
              onClick={() => onSelect(id)}
            >
              <Icon className={styles.icon} filled={isSelected} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <div className={styles.links}>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className={styles.item}
          aria-label="User app (opens in a new tab)"
          title="Open the user app in a new tab"
        >
          <OpenRegular className={styles.icon} />
          <span>User app</span>
        </a>
      </div>
      <div className={styles.foot}>
        <Text size={200} className={styles.footLabel}>Data language</Text>
        <DataLangSwitch asText />
      </div>
    </FluentProvider>
  );
};

export default NavRail;
