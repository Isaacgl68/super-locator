import React from 'react';
import { MessageBar, MessageBarBody, Spinner, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

const GUTTER = '24px'; // the tables' first and last columns line up with it (tableStyles.js)

const useStyles = makeStyles({
  root: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto', // only on a very low screen: else the list scrolls, under the title and the toolbar
    backgroundColor: tokens.colorNeutralBackground1,
  },
  titleRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalS,
    flexShrink: 0,
    minHeight: '56px',
    boxSizing: 'border-box',
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: GUTTER,
  },
  count: { color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums' },
  actions: { marginInlineStart: 'auto' },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalS,
    flexShrink: 0,
    paddingInline: GUTTER,
    paddingBottom: tokens.spacingVerticalM,
  },
  body: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: '200px',
    overflow: 'auto',
    borderTopWidth: tokens.strokeWidthThin,
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorNeutralStroke2,
  },
  message: { display: 'block', paddingBlock: tokens.spacingVerticalL, paddingInline: GUTTER },
  cards: { backgroundColor: tokens.colorNeutralBackground2 },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))',
    gap: tokens.spacingHorizontalM,
    paddingBlock: tokens.spacingVerticalL,
    paddingInline: GUTTER,
  },
});

/**
 * A list page: title and toolbar, and under them the rows, which scroll: from edge to edge as the page draws them
 * (renderList, a table) or as a grid of cards; with loading/error/empty states. It only shows: the data, filters and sort live in the module's MobX store.
 * @param {string} title page heading, also used in messages ("Could not load stores")
 * @param {any[]|null} rows all rows; null while the first load runs
 * @param {any[]} [shown] the rows to show (filtered/sorted by the toolbar); default: rows
 * @param {string|null} [error] load error message (old rows stay shown under it)
 * @param {(row: any) => React.ReactNode} [renderRow] one card per row (give it a key)
 * @param {(rows: any[]) => React.ReactNode} [renderList] draws the shown rows itself (e.g. a table) instead of the card grid
 * @param {React.ReactNode} [toolbar] controls above the list (sort, filters), shown once there are rows
 * @param {React.ReactNode} [actions] buttons at the end of the title's row (e.g. Add), shown once loaded
 * @param {string} [countLabel] what the rows are in the count next to the title ("12 top-level categories"); default: the title
 */
const ListPage = ({ title, rows, shown = rows, error, renderRow, renderList, toolbar, actions, countLabel }) => {
  const styles = useStyles();
  const loaded = rows != null;
  const what = title.toLowerCase();
  const counted = countLabel ?? what;
  const asCards = loaded && shown.length > 0 && !renderList;
  return (
    <div className={styles.root}>
      <div className={styles.titleRow}>
        <Text as="h1" size={500} weight="semibold">{title}</Text>
        {loaded && rows.length > 0 && (
          <Text size={200} className={styles.count} aria-live="polite">
            {shown.length === rows.length ? `${rows.length} ${counted}` : `${shown.length} of ${rows.length} ${counted}`}
          </Text>
        )}
        {loaded && <div className={styles.actions}>{actions}</div>}
      </div>
      {loaded && rows.length > 0 && toolbar && <div className={styles.toolbar}>{toolbar}</div>}
      <div className={mergeClasses(styles.body, asCards && styles.cards)}>
        {error && (
          <div className={styles.message}>
            <MessageBar intent="error">
              <MessageBarBody>Could not load {what}: {error}</MessageBarBody>
            </MessageBar>
          </div>
        )}
        {!loaded && !error && (
          <div className={styles.message}>
            <Spinner size="small" labelPosition="after" style={{ justifyContent: 'flex-start' }} label={`Loading ${what}...`} />
          </div>
        )}
        {loaded && rows.length === 0 && <Text className={styles.message}>No {what} yet.</Text>}
        {loaded && rows.length > 0 && shown.length === 0 && (
          <Text className={styles.message}>No {what} match the filters.</Text>
        )}
        {loaded && shown.length > 0 && renderList?.(shown)}
        {asCards && <div className={styles.list}>{shown.map((r) => renderRow(r))}</div>}
      </div>
    </div>
  );
};

export default ListPage;
