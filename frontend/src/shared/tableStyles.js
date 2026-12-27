import { makeStyles, tokens } from '@fluentui/react-components';

const GUTTER = '24px'; // ListPage's side padding: the first and last columns line up with the title and the buttons

/**
 * Shared look of the admin list tables (categories, chains, stores): from edge to edge of the page, a header that
 * sticks while the list scrolls, group rows with a chevron, one-line truncated text, right-aligned row actions.
 */
const useTableStyles = makeStyles({
  // may be wider than a narrow screen: the list then scrolls sideways
  root: { minWidth: '600px', fontVariantNumeric: 'tabular-nums' },
  table: {
    tableLayout: 'fixed',
    '& th:first-child, & td:first-child': { paddingInlineStart: GUTTER },
    '& th:last-child, & td:last-child': { paddingInlineEnd: `calc(${GUTTER} - 4px)` }, // the last icon ends at the gutter
  },
  head: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    backgroundColor: tokens.colorNeutralBackground2,
    '& th': {
      color: tokens.colorNeutralForeground3,
      fontSize: tokens.fontSizeBase200,
      fontWeight: tokens.fontWeightSemibold,
    },
  },
  // header cell with a title on the left and Expand all / Collapse all on the right
  headSplit: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', whiteSpace: 'nowrap' },
  group: {
    backgroundColor: tokens.colorNeutralBackground2,
    ':hover': { backgroundColor: tokens.colorNeutralBackground3 },
  },
  name: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, minWidth: 0 },
  toggle: { minWidth: 'auto', flexShrink: 0, marginInlineStart: '-4px' },
  spacer: { width: '24px', flexShrink: 0 },
  text: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  muted: { color: tokens.colorNeutralForeground3 },
  empty: { color: tokens.colorNeutralForeground3, fontStyle: 'italic' },
  // quiet until the row is pointed at (or the button has the focus)
  actions: { display: 'flex', justifyContent: 'flex-end', '& button:not(:hover)': { color: tokens.colorNeutralForeground3 } },
});

export default useTableStyles;
