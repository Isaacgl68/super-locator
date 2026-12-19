import React from 'react';
import { Caption1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import {
  BuildingMultipleFilled,
  BuildingMultipleRegular,
  BuildingShopFilled,
  BuildingShopRegular,
  TagMultipleFilled,
  TagMultipleRegular,
  bundleIcon,
} from '@fluentui/react-icons';

const StoresIcon = bundleIcon(BuildingShopFilled, BuildingShopRegular);
const ChainsIcon = bundleIcon(BuildingMultipleFilled, BuildingMultipleRegular);
const CategoriesIcon = bundleIcon(TagMultipleFilled, TagMultipleRegular);

/** The admin sections, top to bottom. */
const NAV_ITEMS = [
  { id: 'stores', label: 'Stores', Icon: StoresIcon },
  { id: 'chains', label: 'Chains', Icon: ChainsIcon },
  { id: 'categories', label: 'Categories', Icon: CategoriesIcon },
];

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    rowGap: tokens.spacingVerticalXS,
    width: '72px',
    flexShrink: 0,
    paddingBlock: tokens.spacingVerticalS,
    backgroundColor: tokens.colorNeutralBackground3,
    borderRight: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
  },
  item: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: '2px',
    marginInline: tokens.spacingHorizontalXS,
    paddingBlock: tokens.spacingVerticalS,
    border: 'none',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground2,
    cursor: 'pointer',
    fontFamily: tokens.fontFamilyBase,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover, color: tokens.colorNeutralForeground1 },
    ':active': { backgroundColor: tokens.colorSubtleBackgroundPressed },
    ':focus-visible': { outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}` },
  },
  selected: {
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorSubtleBackgroundSelected,
    ':hover': { color: tokens.colorBrandForeground1 },
    // indicator bar on the left edge
    '::before': {
      content: '""',
      position: 'absolute',
      left: `calc(-1 * ${tokens.spacingHorizontalXS})`,
      top: '25%',
      bottom: '25%',
      width: '3px',
      borderRadius: tokens.borderRadiusSmall,
      backgroundColor: tokens.colorBrandStroke1,
    },
  },
  icon: { fontSize: '24px' },
});

/**
 * Admin main navigation, on the left of the screen.
 * @param {string} selected id of the current section (NAV_ITEMS)
 * @param {(id: string) => void} onSelect
 */
const NavRail = ({ selected, onSelect }) => {
  const styles = useStyles();
  return (
    <nav className={styles.root} aria-label="Admin sections">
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
            <Caption1>{label}</Caption1>
          </button>
        );
      })}
    </nav>
  );
};

export default NavRail;
