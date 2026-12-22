import React from 'react';
import { MessageBar, MessageBarBody, Spinner, Text, Title2, makeStyles, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  root: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    rowGap: tokens.spacingVerticalL,
    overflowY: 'auto',
    padding: tokens.spacingHorizontalXXL,
    backgroundColor: tokens.colorNeutralBackground2,
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
  },
  toolbar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: tokens.spacingHorizontalL,
  },
  count: {
    marginInlineStart: 'auto',
    color: tokens.colorNeutralForeground3,
  },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: tokens.spacingHorizontalL,
  },
});

/**
 * A list page: title, toolbar and the rows as a grid of cards (or as the page draws them: renderList), with
 * loading/error/empty states. It only shows: the data, filters and sort live in the module's MobX store.
 * @param {string} title page heading, also used in messages ("Could not load stores")
 * @param {any[]|null} rows all rows; null while the first load runs
 * @param {any[]} [shown] the rows to show (filtered/sorted by the toolbar); default: rows
 * @param {string|null} [error] load error message (old rows stay shown under it)
 * @param {(row: any) => React.ReactNode} [renderRow] one card per row (give it a key)
 * @param {(rows: any[]) => React.ReactNode} [renderList] draws the shown rows itself (e.g. a table) instead of the card grid
 * @param {React.ReactNode} [toolbar] controls above the list (sort, filters), shown once there are rows
 * @param {React.ReactNode} [actions] buttons next to the title (e.g. Add), shown once loaded
 * @param {string} [countLabel] what the rows are in the toolbar count ("12 top-level categories"); default: the title
 */
const ListPage = ({ title, rows, shown = rows, error, renderRow, renderList, toolbar, actions, countLabel }) => {
  const styles = useStyles();
  const loaded = rows != null;
  const what = title.toLowerCase();
  const counted = countLabel ?? what;
  return (
    <div className={styles.root}>
      <div className={styles.titleRow}>
        <Title2 as="h2">{title}</Title2>
        {loaded && actions}
      </div>
      {error && (
        <MessageBar intent="error">
          <MessageBarBody>Could not load {what}: {error}</MessageBarBody>
        </MessageBar>
      )}
      {!loaded && !error && <Spinner labelPosition="after" style={{ alignSelf: 'flex-start' }} label={`Loading ${what}...`} />}
      {loaded && rows.length === 0 && <Text block>No {what} yet.</Text>}
      {loaded && rows.length > 0 && toolbar && (
        <div className={styles.toolbar}>
          {toolbar}
          <Text size={200} className={styles.count} aria-live="polite">
            {shown.length === rows.length ? `${rows.length} ${counted}` : `${shown.length} of ${rows.length} ${counted}`}
          </Text>
        </div>
      )}
      {loaded && rows.length > 0 && shown.length === 0 && <Text block>No {what} match the filters.</Text>}
      {loaded && shown.length > 0 && (renderList
        ? renderList(shown)
        : <div className={styles.list}>{shown.map((r) => renderRow(r))}</div>)}
    </div>
  );
};

export default ListPage;
