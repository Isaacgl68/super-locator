import React, { useEffect, useState } from 'react';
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
 * Loads data and shows it as a grid of cards (or as the page draws it: renderList), with loading/error/empty states.
 * @param {string} title page heading, also used in messages ("Could not load stores")
 * @param {(signal: AbortSignal) => Promise<any>} load fetches the data; keep it stable (module level) or it reloads every render
 * @param {(data: any) => any[]} [rowsOf] picks the rows from the loaded data (default: data itself)
 * @param {(row: any, data: any) => React.ReactNode} renderRow one card per row (give it a key)
 * @param {(rows: any[], data: any) => React.ReactNode} [renderList] draws the shown rows itself (e.g. a table) instead of the card grid
 * @param {(data: any) => React.ReactNode} [toolbar] controls above the list (sort, filters), shown once loaded
 * @param {(rows: any[], data: any) => any[]} [shownRows] filters/sorts the rows for display (toolbar state)
 * @param {(data: any) => React.ReactNode} [actions] buttons next to the title (e.g. Add), shown once loaded
 * @param {any} [reloadKey] change it to load again (after an add/edit/delete); the old rows stay shown meanwhile
 * @param {string} [countLabel] what the rows are in the toolbar count ("12 top-level categories"); default: the title
 */
const ListPage = ({ title, load, rowsOf = (d) => d, renderRow, renderList, toolbar, shownRows, actions, reloadKey, countLabel }) => {
  const styles = useStyles();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal)
      .then((d) => { setData(d); setError(null); })
      .catch((e) => { if (!ctrl.signal.aborted) setError(e.message); });
    return () => ctrl.abort();
  }, [load, reloadKey]);

  const rows = data && rowsOf(data);
  const shown = rows && (shownRows ? shownRows(rows, data) : rows);
  const what = title.toLowerCase();
  const counted = countLabel ?? what;
  return (
    <div className={styles.root}>
      <div className={styles.titleRow}>
        <Title2 as="h2">{title}</Title2>
        {data && actions && actions(data)}
      </div>
      {error && (
        <MessageBar intent="error">
          <MessageBarBody>Could not load {what}: {error}</MessageBarBody>
        </MessageBar>
      )}
      {!data && !error && <Spinner labelPosition="after" style={{ alignSelf: 'flex-start' }} label={`Loading ${what}...`} />}
      {rows && rows.length === 0 && <Text block>No {what} yet.</Text>}
      {rows && rows.length > 0 && toolbar && (
        <div className={styles.toolbar}>
          {toolbar(data)}
          <Text size={200} className={styles.count} aria-live="polite">
            {shown.length === rows.length ? `${rows.length} ${counted}` : `${shown.length} of ${rows.length} ${counted}`}
          </Text>
        </div>
      )}
      {rows && rows.length > 0 && shown.length === 0 && <Text block>No {what} match the filters.</Text>}
      {shown && shown.length > 0 && (renderList
        ? renderList(shown, data)
        : <div className={styles.list}>{shown.map((r) => renderRow(r, data))}</div>)}
    </div>
  );
};

export default ListPage;
