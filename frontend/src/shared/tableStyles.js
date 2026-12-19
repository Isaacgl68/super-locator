import { makeStyles, tokens } from '@fluentui/react-components';

/**
 * Shared look of the admin list tables (categories, chains, stores): a raised panel, a header that sticks while
 * `ListPage` scrolls, shaded group rows with a chevron, one-line truncated text, right-aligned row actions.
 */
const useTableStyles = makeStyles({
  root: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusLarge,
    boxShadow: tokens.shadow4,
    // the page scrolls; keep the rounded corners
    overflow: 'clip',
  },
  table: { tableLayout: 'fixed' },
  head: {
    position: 'sticky',
    top: `calc(-1 * ${tokens.spacingHorizontalXXL})`, // ListPage's top padding
    zIndex: 1,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  // header cell with a title on the left and Expand all / Collapse all on the right
  headSplit: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  group: {
    backgroundColor: tokens.colorNeutralBackground3,
    ':hover': { backgroundColor: tokens.colorNeutralBackground3Hover },
  },
  name: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, minWidth: 0 },
  toggle: { minWidth: 'auto', flexShrink: 0 },
  spacer: { width: '24px', flexShrink: 0 },
  text: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  muted: { color: tokens.colorNeutralForeground3 },
  empty: { color: tokens.colorNeutralForeground3, fontStyle: 'italic' },
  actions: { display: 'flex', justifyContent: 'flex-end' },
});

export default useTableStyles;
