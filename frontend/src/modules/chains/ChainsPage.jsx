import React, { useState } from 'react';
import {
  Button,
  Card,
  CardHeader,
  Dropdown,
  Field,
  Option,
  SearchBox,
  Text,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { AddRegular, BuildingMultipleRegular, DeleteRegular, DismissRegular, EditRegular } from '@fluentui/react-icons';
import Api from '../../shared/api.js';
import ListPage from '../../shared/ListPage.jsx';
import ChainDialog from './ChainDialog.jsx';
import DeleteChainDialog from './DeleteChainDialog.jsx';

const useStyles = makeStyles({
  icon: {
    fontSize: '32px',
    color: tokens.colorBrandForeground1,
  },
  search: { width: '240px' },
  cardActions: { display: 'flex', columnGap: tokens.spacingHorizontalXXS },
  dropdown: { minWidth: '220px' },
});

const storesText = (n) => (n === 1 ? '1 store' : `${n} stores`);
const NO_SECTOR = 'No type';

// Default: by type, then name; chains with no type go last.
const SORTS = {
  sector: {
    label: 'Type, then name',
    compare: (a, b) => (!a.sectorId - !b.sectorId) || byName(a.sectorName, b.sectorName) || byName(a.name, b.name),
  },
  name: { label: 'Name', compare: (a, b) => byName(a.name, b.name) },
};
const DEFAULT_SORT = 'sector';
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const byName = (a, b) => collator.compare(a, b);

// Chains (with their sector name) plus the sectors, each with its number of chains.
const load = async (signal) => {
  const [chains, sectors] = await Promise.all([Api.getChains(signal), Api.getRetailSectors(signal)]);
  const sectorNames = new Map(sectors.map((t) => [t.id, t.name]));
  const rows = chains.map((c) => ({ ...c, sectorName: (c.sectorId && sectorNames.get(c.sectorId)) || NO_SECTOR }));
  const counts = new Map();
  for (const c of chains) counts.set(c.sectorId, (counts.get(c.sectorId) ?? 0) + 1);
  return { chains: rows, sectors: sectors.map((t) => ({ ...t, chainCount: counts.get(t.id) ?? 0 })) };
};

/**
 * Admin: the list of retail chains (Shufersal, IKEA...): sort by name/type,
 * filter by name and type, add/edit in a popup, delete after confirming.
 */
const ChainsPage = () => {
  const styles = useStyles();
  const [editing, setEditing] = useState(null); // { chain: null (add) | chain } while the popup is open
  const [deleting, setDeleting] = useState(null); // the chain whose delete is being confirmed
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  const openEditor = (chain) => setEditing({ chain });
  const [query, setQuery] = useState('');
  const [sectorIds, setSectorIds] = useState([]); // empty = all types
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);

  const shownRows = (chains) => {
    const q = query.trim().toLocaleLowerCase();
    return chains
      .filter((c) => !q || c.name.toLocaleLowerCase().includes(q))
      .filter((c) => sectorIds.length === 0 || sectorIds.includes(c.sectorId))
      .sort(SORTS[sortBy].compare);
  };

  const toolbar = ({ sectors }) => {
    const selectedNames = sectors.filter((t) => sectorIds.includes(t.id)).map((t) => t.name).join(', ');
    return (
      <>
        <Field label="Name">
          <SearchBox
            className={styles.search}
            placeholder="Contains..."
            value={query}
            onChange={(_, d) => setQuery(d.value)}
          />
        </Field>
        <Field label="Type">
          <Dropdown
            className={styles.dropdown}
            multiselect
            placeholder="All types"
            selectedOptions={sectorIds}
            value={selectedNames}
            onOptionSelect={(_, d) => setSectorIds(d.selectedOptions)}
          >
            {sectors.map((t) => (
              <Option key={t.id} value={t.id} text={t.name} disabled={t.chainCount === 0 && !sectorIds.includes(t.id)}>
                {`${t.name} (${t.chainCount})`}
              </Option>
            ))}
          </Dropdown>
        </Field>
        {(query || sectorIds.length > 0) && (
          <Button
            appearance="subtle"
            icon={<DismissRegular />}
            onClick={() => { setQuery(''); setSectorIds([]); }}
          >
            Clear filters
          </Button>
        )}
        <Field label="Sort by">
          <Dropdown
            className={styles.dropdown}
            selectedOptions={[sortBy]}
            value={SORTS[sortBy].label}
            onOptionSelect={(_, d) => d.optionValue && setSortBy(d.optionValue)}
          >
            {Object.entries(SORTS).map(([id, s]) => (
              <Option key={id} value={id}>{s.label}</Option>
            ))}
          </Dropdown>
        </Field>
      </>
    );
  };

  return (
    <ListPage
      title="Chains"
      load={load}
      reloadKey={reloadKey}
      actions={({ sectors }) => (
        <>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => openEditor(null)}>
            Add chain
          </Button>
          {editing && (
            <ChainDialog
              chain={editing.chain}
              sectors={sectors}
              onSaved={() => { setEditing(null); reload(); }}
              onClose={() => setEditing(null)}
            />
          )}
          {deleting && (
            <DeleteChainDialog
              chain={deleting}
              onDeleted={() => { setDeleting(null); reload(); }}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
      rowsOf={(d) => d.chains}
      toolbar={toolbar}
      shownRows={shownRows}
      renderRow={(c) => (
        <Card key={c.id}>
          <CardHeader
            image={<BuildingMultipleRegular className={styles.icon} />}
            header={<Text weight="semibold">{c.name}</Text>}
            description={<Text size={200}>{c.sectorName} · {storesText(c.storeCount)}</Text>}
            action={
              <div className={styles.cardActions}>
                <Tooltip content="Edit" relationship="description" withArrow>
                  <Button appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${c.name}`} onClick={() => openEditor(c)} />
                </Tooltip>
                <Tooltip content="Delete" relationship="description" withArrow>
                  <Button appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)} />
                </Tooltip>
              </div>
            }
          />
        </Card>
      )}
    />
  );
};

export default ChainsPage;
