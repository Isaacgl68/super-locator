import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  makeStyles,
} from '@fluentui/react-components';
import useTableStyles from '../../shared/tableStyles.js';
import ChainActions from './ChainActions.jsx';

const useStyles = makeStyles({
  typeCol: { width: '220px' },
  storesCol: { width: '120px' },
  actionsCol: { width: '96px' },
});

/**
 * Chains as a plain table: Chain / Type / Stores / actions, in the given (filtered, sorted) order.
 * @param {object[]} chains rows with `sectorName` and `storeCount`
 * @param {{ onEdit, onDelete }} handlers called with a chain
 */
const ChainTable = ({ chains, onEdit, onDelete }) => {
  const styles = { ...useTableStyles(), ...useStyles() };
  return (
    <div className={styles.root}>
      <Table size="small" className={styles.table} aria-label="Chains">
        <TableHeader className={styles.head}>
          <TableRow>
            <TableHeaderCell>Chain</TableHeaderCell>
            <TableHeaderCell className={styles.typeCol}>Type</TableHeaderCell>
            <TableHeaderCell className={styles.storesCol}>Stores</TableHeaderCell>
            <TableHeaderCell className={styles.actionsCol} aria-label="Actions" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {chains.map((c) => (
            <TableRow key={c.id}>
              <TableCell>
                <Text block className={styles.text} weight="semibold" title={c.name}>{c.name}</Text>
              </TableCell>
              <TableCell>
                <Text block className={`${styles.text} ${c.sectorId ? '' : styles.empty}`}>{c.sectorName}</Text>
              </TableCell>
              <TableCell>
                <Text className={c.storeCount ? undefined : styles.empty}>{c.storeCount || 'None'}</Text>
              </TableCell>
              <TableCell>
                <div className={styles.actions}>
                  <ChainActions chain={c} size="small" onEdit={onEdit} onDelete={onDelete} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default ChainTable;
