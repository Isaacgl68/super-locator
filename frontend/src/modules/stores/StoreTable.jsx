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
  mergeClasses,
} from '@fluentui/react-components';
import {
  ArrowMaximizeVerticalRegular,
  ArrowMinimizeVerticalRegular,
  ChevronDownRegular,
  ChevronRightRegular,
} from '@fluentui/react-icons';
import useTableStyles from '../../shared/tableStyles.js';
import StoreActions from './StoreActions.jsx';
import ProvisionStatus from './ProvisionStatus.jsx';

const NO_CHAIN_KEY = ''; // group key of the stores without a chain

const useStyles = makeStyles({
  wide: { minWidth: '940px' }, // more columns than the other lists
  nameCol: { width: '28%' },
  idCol: { width: '64px' },
  typeCol: { width: '152px' },
  statusCol: { width: '104px' },
  actionsCol: { width: '88px' },
  storeName: { paddingInlineStart: '24px' }, // under the group's name, past its chevron
  groupCount: { flexShrink: 0 },
});

const storesText = (n) => (n === 1 ? '1 store' : `${n} stores`);
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

// [{ key, name, stores }] by chain name, "Independent" (no chain) last; each group keeps the stores' order (the page's sort).
const groupByChain = (stores) => {
  const groups = new Map();
  for (const s of stores) {
    const key = s.chainId || NO_CHAIN_KEY;
    if (!groups.has(key)) groups.set(key, { key, name: s.chainName, stores: [] });
    groups.get(key).stores.push(s);
  }
  return [...groups.values()].sort((a, b) =>
    (a.key === NO_CHAIN_KEY) - (b.key === NO_CHAIN_KEY) || collator.compare(a.name, b.name));
};

/**
 * Stores as a table grouped by chain: a shaded group row per chain (collapse/expand with the chevron, all at
 * once from the header) with its stores below: Store / # / Type / Address / Status / actions.
 * @param {object[]} stores rows to show, filtered and sorted (with chainName, sectorName, address)
 * @param {{ onOpenFloorEditor, onEdit, onDelete }} handlers see StoreActions
 */
const StoreTable = ({ stores, ...handlers }) => {
  const styles = { ...useTableStyles(), ...useStyles() };
  const [collapsed, setCollapsed] = useState(() => new Set()); // group keys; empty = all expanded
  const groups = groupByChain(stores);
  const allCollapsed = groups.every((g) => collapsed.has(g.key));

  const toggle = (key) => setCollapsed((set) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const rows = [];
  for (const g of groups) {
    const open = !collapsed.has(g.key);
    rows.push(
      <TableRow key={`group:${g.key}`} className={styles.group} aria-level={1}>
        <TableCell colSpan={6}>
          <div className={styles.name}>
            <Button
              className={styles.toggle}
              size="small"
              appearance="transparent"
              icon={open ? <ChevronDownRegular /> : <ChevronRightRegular />}
              aria-expanded={open}
              aria-label={`${open ? 'Collapse' : 'Expand'} ${g.name}`}
              onClick={() => toggle(g.key)}
            />
            <Text className={styles.text} weight="semibold" title={g.name}>{g.name}</Text>
            <Text size={200} className={mergeClasses(styles.muted, styles.groupCount)}>
              {storesText(g.stores.length)}
            </Text>
          </div>
        </TableCell>
      </TableRow>,
    );
    if (!open) continue;
    for (const s of g.stores) {
      rows.push(
        <TableRow key={s.id} aria-level={2}>
          <TableCell>
            <div className={mergeClasses(styles.name, styles.storeName)}>
              <Text block className={styles.text} title={s.name}>{s.name}</Text>
            </div>
          </TableCell>
          <TableCell><Text className={styles.muted}>{s.id}</Text></TableCell>
          <TableCell>
            <Text block className={mergeClasses(styles.text, !s.effectiveSectorId && styles.empty)}>{s.sectorName}</Text>
          </TableCell>
          <TableCell>
            <Text block className={mergeClasses(styles.text, !s.address && styles.empty)} title={s.address}>
              {s.address || 'No address'}
            </Text>
          </TableCell>
          <TableCell><ProvisionStatus status={s.provisionStatus} /></TableCell>
          <TableCell>
            <div className={styles.actions}>
              <StoreActions store={s} size="small" {...handlers} />
            </div>
          </TableCell>
        </TableRow>,
      );
    }
  }

  return (
    <div className={mergeClasses(styles.root, styles.wide)}>
      <Table size="small" className={styles.table} aria-label="Stores">
        <TableHeader className={styles.head}>
          <TableRow>
            <TableHeaderCell className={styles.nameCol}>
              <div className={styles.headSplit}>
                <span>Store</span>
                <Button
                  size="small"
                  appearance="subtle"
                  icon={allCollapsed ? <ArrowMaximizeVerticalRegular /> : <ArrowMinimizeVerticalRegular />}
                  onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((g) => g.key)))}
                >
                  {allCollapsed ? 'Expand all' : 'Collapse all'}
                </Button>
              </div>
            </TableHeaderCell>
            <TableHeaderCell className={styles.idCol}>Store #</TableHeaderCell>
            <TableHeaderCell className={styles.typeCol}>Type</TableHeaderCell>
            <TableHeaderCell>Address</TableHeaderCell>
            <TableHeaderCell className={styles.statusCol}>Status</TableHeaderCell>
            <TableHeaderCell className={styles.actionsCol} aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>{rows}</TableBody>
      </Table>
    </div>
  );
};

export default StoreTable;
