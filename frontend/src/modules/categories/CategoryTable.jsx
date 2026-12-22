import React from 'react';
import { observer } from 'mobx-react';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  makeStyles,
} from '@fluentui/react-components';
import { ArrowMinimizeVerticalRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import useTableStyles from '../../shared/tableStyles.js';
import CategoryActions from './CategoryActions.jsx';
import { ContentsStatus, ContentsToggle, ProductActions, ProductName } from './CategoryContents.jsx';
import Highlight from './Highlight.jsx';
import { contentsOf, countText } from './tree.js';

const INDENT = 28; // px per level

const useStyles = makeStyles({
  countCol: { width: '200px' },
  actionsCol: { width: '128px' },
});

/**
 * One category's row, then the rows of what is shown in it (sub-categories, products). An observer of its own, so
 * opening a category redraws this row and what is under it, not the whole table. The inner function has another name
 * on purpose: a <CategoryRow> in it must be the observer, not the plain function.
 */
const CategoryRow = observer(function CategoryRowView({ node, depth }) {
  const styles = { ...useTableStyles(), ...useStyles() };
  const { categories: store } = useRootStore();
  const { query } = store;
  const contents = contentsOf(node, store.open);
  const isGroup = depth === 0;
  const count = countText(node);
  const indent = { paddingInlineStart: (depth + 1) * INDENT + 24 }; // products: past the chevron of their level
  return (
    <>
      <TableRow className={isGroup ? styles.group : undefined} aria-level={depth + 1}>
        <TableCell>
          <div className={styles.name} style={{ paddingInlineStart: depth * INDENT }}>
            <ContentsToggle category={node} contents={contents} />
            <Text className={styles.text} weight={isGroup || node.match ? 'semibold' : 'regular'} title={node.name}>
              <Highlight text={node.name} query={query} />
            </Text>
          </div>
        </TableCell>
        <TableCell>
          {(count || isGroup) && (
            <Text size={200} className={count ? styles.muted : styles.empty}>{count || 'None'}</Text>
          )}
        </TableCell>
        <TableCell>
          <div className={styles.actions}>
            <CategoryActions category={node} size="small" />
          </div>
        </TableCell>
      </TableRow>
      {contents.children.map((c) => <CategoryRow key={c.id} node={c} depth={depth + 1} />)}
      {contents.products.map((p) => (
        <TableRow key={`product-${p.id}`} aria-level={depth + 2}>
          <TableCell colSpan={2}><div style={indent}><ProductName product={p} query={query} /></div></TableCell>
          <TableCell><ProductActions product={p} /></TableCell>
        </TableRow>
      ))}
      {(contents.loading || contents.error) && (
        <TableRow aria-level={depth + 2}>
          <TableCell colSpan={3}><div style={indent}><ContentsStatus contents={contents} /></div></TableCell>
        </TableRow>
      )}
    </>
  );
});

/**
 * Categories as a table: a group row per top-level category, what is in it indented below once it is opened (loaded
 * then). A search result is shown open down to the matches; the chevron then shows the rest of a category.
 * @param {object[]} roots top-level nodes (tree.js) to show, filtered and sorted
 */
const CategoryTable = observer(function CategoryTable({ roots }) {
  const styles = { ...useTableStyles(), ...useStyles() };
  const { categories: store } = useRootStore();
  return (
    <div className={styles.root}>
      <Table size="small" className={styles.table} aria-label="Categories">
        <TableHeader className={styles.head}>
          <TableRow>
            <TableHeaderCell>
              <div className={styles.headSplit}>
                <span>Category</span>
                {store.open.size > 0 && (
                  <Button size="small" appearance="subtle" icon={<ArrowMinimizeVerticalRegular />} onClick={store.collapseAll}>
                    Collapse all
                  </Button>
                )}
              </div>
            </TableHeaderCell>
            <TableHeaderCell className={styles.countCol}>Contents</TableHeaderCell>
            <TableHeaderCell className={styles.actionsCol} aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>{roots.map((r) => <CategoryRow key={r.id} node={r} depth={0} />)}</TableBody>
      </Table>
    </div>
  );
});

export default CategoryTable;
