import React, { useState } from 'react';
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
  tokens,
} from '@fluentui/react-components';
import {
  ArrowMaximizeVerticalRegular,
  ArrowMinimizeVerticalRegular,
  ChevronDownRegular,
  ChevronRightRegular,
} from '@fluentui/react-icons';
import CategoryActions from './CategoryActions.jsx';
import Highlight from './Highlight.jsx';

const INDENT = 28; // px per level

const useStyles = makeStyles({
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
    top: `calc(-1 * ${tokens.spacingHorizontalXXL})`, // the page's top padding
    zIndex: 1,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  headName: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  countCol: { width: '160px' },
  actionsCol: { width: '128px' },
  group: {
    backgroundColor: tokens.colorNeutralBackground3,
    ':hover': { backgroundColor: tokens.colorNeutralBackground3Hover },
  },
  name: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, minWidth: 0 },
  toggle: { minWidth: 'auto', flexShrink: 0 },
  spacer: { width: '24px', flexShrink: 0 },
  text: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  count: { color: tokens.colorNeutralForeground3 },
  actions: { display: 'flex', justifyContent: 'flex-end' },
  empty: { color: tokens.colorNeutralForeground3, fontStyle: 'italic' },
});

const subText = (n) => (n === 1 ? '1 sub-category' : `${n} sub-categories`);

/**
 * Categories as a table grouped by top-level category: a group row per top-level
 * category (collapse/expand with the chevron, all at once from the header), its
 * sub-categories indented below. While searching everything is expanded.
 * @param {object[]} roots tree nodes (tree.js) to show, filtered and sorted
 * @param {string} query the search text (highlighted)
 * @param {{ onAddSub, onEdit, onDelete }} handlers called with a category
 */
const CategoryTable = ({ roots, query, onAddSub, onEdit, onDelete }) => {
  const styles = useStyles();
  const [collapsed, setCollapsed] = useState(() => new Set()); // ids; empty = all expanded
  const searching = query.trim() !== '';
  const handlers = { onAddSub, onEdit, onDelete };

  const toggle = (id) => setCollapsed((set) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allCollapsed = roots.every((r) => r.children.length === 0 || collapsed.has(r.id));

  const rows = [];
  const addRows = (node, depth) => {
    const open = searching || !collapsed.has(node.id);
    const hasChildren = node.children.length > 0;
    const isGroup = depth === 0;
    rows.push(
      <TableRow key={node.id} className={isGroup ? styles.group : undefined} aria-level={depth + 1}>
        <TableCell>
          <div className={styles.name} style={{ paddingInlineStart: depth * INDENT }}>
            {hasChildren && !searching ? (
              <Button
                className={styles.toggle}
                size="small"
                appearance="transparent"
                icon={open ? <ChevronDownRegular /> : <ChevronRightRegular />}
                aria-expanded={open}
                aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`}
                onClick={() => toggle(node.id)}
              />
            ) : <span className={styles.spacer} />}
            <Text className={styles.text} weight={isGroup || node.match ? 'semibold' : 'regular'} title={node.name}>
              <Highlight text={node.name} query={query} />
            </Text>
          </div>
        </TableCell>
        <TableCell>
          {(isGroup || hasChildren) && (
            <Text size={200} className={node.total ? styles.count : styles.empty}>
              {node.total ? subText(node.total) : 'None'}
            </Text>
          )}
        </TableCell>
        <TableCell>
          <div className={styles.actions}>
            <CategoryActions category={node} size="small" {...handlers} />
          </div>
        </TableCell>
      </TableRow>,
    );
    if (open) for (const child of node.children) addRows(child, depth + 1);
  };
  for (const root of roots) addRows(root, 0);

  return (
    <div className={styles.root}>
      <Table size="small" className={styles.table} aria-label="Categories">
        <TableHeader className={styles.head}>
          <TableRow>
            <TableHeaderCell>
              <div className={styles.headName}>
                <span>Category</span>
                {!searching && (
                  <Button
                    size="small"
                    appearance="subtle"
                    icon={allCollapsed ? <ArrowMaximizeVerticalRegular /> : <ArrowMinimizeVerticalRegular />}
                    onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(roots.map((r) => r.id)))}
                  >
                    {allCollapsed ? 'Expand all' : 'Collapse all'}
                  </Button>
                )}
              </div>
            </TableHeaderCell>
            <TableHeaderCell className={styles.countCol}>Sub-categories</TableHeaderCell>
            <TableHeaderCell className={styles.actionsCol} aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>{rows}</TableBody>
      </Table>
    </div>
  );
};

export default CategoryTable;
