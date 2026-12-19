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
import { AddRegular, BuildingShopRegular, DeleteRegular, DismissRegular, EditRegular, MapRegular } from '@fluentui/react-icons';
import Api from '../../shared/api.js';
import ListPage from '../../shared/ListPage.jsx';
import StoreDialog from './StoreDialog.jsx';
import DeleteStoreDialog from './DeleteStoreDialog.jsx';

const useStyles = makeStyles({
  icon: {
    fontSize: '32px',
    color: tokens.colorBrandForeground1,
  },
  search: { width: '240px' },
  dropdown: { minWidth: '180px' },
  cardActions: { display: 'flex', columnGap: tokens.spacingHorizontalXXS },
});

// Filter value for stores without a chain / type / city (not a real id).
const NONE = '\u0000none';
const NO_CHAIN = 'No chain';
const NO_TYPE = 'No type';
const NO_CITY = 'No city';

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const byName = (a, b) => collator.compare(a, b);
// Rows missing the key (chainId, effectiveSectorId, city) go last.
const missingLast = (key) => (a, b) => !a[key] - !b[key];

const SORTS = {
  chain: {
    label: 'Chain, then name',
    compare: (a, b) => missingLast('chainId')(a, b) || byName(a.chainName, b.chainName) || byName(a.name, b.name),
  },
  name: { label: 'Name', compare: (a, b) => byName(a.name, b.name) },
  city: {
    label: 'City, then name',
    compare: (a, b) => missingLast('city')(a, b) || byName(a.city ?? '', b.city ?? '') || byName(a.name, b.name),
  },
  type: {
    label: 'Type, then name',
    compare: (a, b) => missingLast('effectiveSectorId')(a, b) || byName(a.sectorName, b.sectorName) || byName(a.name, b.name),
  },
  id: { label: 'Store #', compare: (a, b) => byName(a.id, b.id) },
};
const DEFAULT_SORT = 'chain';

// "Dizengoff St 50, Dizengoff Center, Gate 3, Tel Aviv-Yafo" (empty parts skipped)
const addressOf = (s) => [s.address1, s.address2, s.city].filter(Boolean).join(', ');

// Filter options: [{ value, label, count }] sorted by label, the "none" option last.
const optionsOf = (rows, valueOf, labelOf, noneLabel) => {
  const map = new Map();
  for (const r of rows) {
    const value = valueOf(r) || NONE;
    const o = map.get(value) ?? { value, label: value === NONE ? noneLabel : labelOf(r), count: 0 };
    o.count += 1;
    map.set(value, o);
  }
  return [...map.values()].sort((a, b) => (a.value === NONE) - (b.value === NONE) || byName(a.label, b.label));
};

// Stores with chain/sector names, plus chains (sorted, for the dialog) and sectors.
const load = async (signal) => {
  const [stores, chains, sectors] = await Promise.all([
    Api.getStores(signal),
    Api.getChains(signal),
    Api.getRetailSectors(signal),
  ]);
  const chainNames = new Map(chains.map((c) => [c.id, c.name]));
  const sectorNames = new Map(sectors.map((t) => [t.id, t.name]));
  const rows = stores.map((s) => ({
    ...s,
    chainName: (s.chainId && chainNames.get(s.chainId)) || NO_CHAIN,
    sectorName: (s.effectiveSectorId && sectorNames.get(s.effectiveSectorId)) || NO_TYPE,
    address: addressOf(s),
  }));
  return { stores: rows, chains: [...chains].sort((a, b) => byName(a.name, b.name)), sectors };
};

// One multi-select filter (none selected = all).
const MultiFilter = ({ label, placeholder, options, selected, onChange, className }) => (
  <Field label={label}>
    <Dropdown
      className={className}
      multiselect
      placeholder={placeholder}
      selectedOptions={selected}
      value={options.filter((o) => selected.includes(o.value)).map((o) => o.label).join(', ')}
      onOptionSelect={(_, d) => onChange(d.selectedOptions)}
    >
      {options.map((o) => (
        <Option key={o.value} value={o.value} text={o.label}>{`${o.label} (${o.count})`}</Option>
      ))}
    </Dropdown>
  </Field>
);

/**
 * Admin landing page: the list of stores. Filter by text/chain/type/city, sort,
 * add/edit in a popup, delete after confirming; "Floor plan" opens the store's editor.
 * @param {(storeId: string) => void} onOpenFloorEditor
 */
const StoresPage = ({ onOpenFloorEditor }) => {
  const styles = useStyles();
  const [editing, setEditing] = useState(null); // { store: null (add) | store } while the popup is open
  const [deleting, setDeleting] = useState(null); // the store whose delete is being confirmed
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  const [query, setQuery] = useState('');
  const [chainIds, setChainIds] = useState([]); // filters: empty = all
  const [sectorIds, setSectorIds] = useState([]);
  const [cities, setCities] = useState([]);
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);
  const filtered = Boolean(query || chainIds.length || sectorIds.length || cities.length);

  const inFilter = (selected, value) => selected.length === 0 || selected.includes(value || NONE);
  const shownRows = (stores) => {
    const q = query.trim().toLocaleLowerCase();
    return stores
      .filter((s) => !q || `${s.name}\n${s.address}\n${s.id}`.toLocaleLowerCase().includes(q))
      .filter((s) => inFilter(chainIds, s.chainId))
      .filter((s) => inFilter(sectorIds, s.effectiveSectorId))
      .filter((s) => inFilter(cities, s.city))
      .sort(SORTS[sortBy].compare);
  };

  const toolbar = ({ stores }) => (
    <>
      <Field label="Search">
        <SearchBox
          className={styles.search}
          placeholder="Name, address, city, #..."
          value={query}
          onChange={(_, d) => setQuery(d.value)}
        />
      </Field>
      <MultiFilter
        label="Chain" placeholder="All chains" className={styles.dropdown}
        options={optionsOf(stores, (s) => s.chainId, (s) => s.chainName, NO_CHAIN)}
        selected={chainIds} onChange={setChainIds}
      />
      <MultiFilter
        label="Type" placeholder="All types" className={styles.dropdown}
        options={optionsOf(stores, (s) => s.effectiveSectorId, (s) => s.sectorName, NO_TYPE)}
        selected={sectorIds} onChange={setSectorIds}
      />
      <MultiFilter
        label="City" placeholder="All cities" className={styles.dropdown}
        options={optionsOf(stores, (s) => s.city, (s) => s.city, NO_CITY)}
        selected={cities} onChange={setCities}
      />
      {filtered && (
        <Button
          appearance="subtle"
          icon={<DismissRegular />}
          onClick={() => { setQuery(''); setChainIds([]); setSectorIds([]); setCities([]); }}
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

  return (
    <ListPage
      title="Stores"
      load={load}
      reloadKey={reloadKey}
      actions={({ chains, sectors }) => (
        <>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => setEditing({ store: null })}>
            Add store
          </Button>
          {editing && (
            <StoreDialog
              store={editing.store}
              chains={chains}
              sectors={sectors}
              onSaved={() => { setEditing(null); reload(); }}
              onClose={() => setEditing(null)}
            />
          )}
          {deleting && (
            <DeleteStoreDialog
              store={deleting}
              onDeleted={() => { setDeleting(null); reload(); }}
              onClose={() => setDeleting(null)}
            />
          )}
        </>
      )}
      rowsOf={(d) => d.stores}
      toolbar={toolbar}
      shownRows={shownRows}
      renderRow={(s) => (
        <Card key={s.id}>
          <CardHeader
            image={<BuildingShopRegular className={styles.icon} />}
            header={<Text weight="semibold">{s.name}</Text>}
            description={
              <Text size={200}>
                {[s.chainName, s.sectorName, s.address, `Store #${s.id}`].filter(Boolean).join(' · ')}
              </Text>
            }
            action={
              <div className={styles.cardActions}>
                <Tooltip content="Floor plan" relationship="description" withArrow>
                  <Button appearance="subtle" icon={<MapRegular />} aria-label={`Floor plan of ${s.name}`} onClick={() => onOpenFloorEditor(s.id)} />
                </Tooltip>
                <Tooltip content="Edit" relationship="description" withArrow>
                  <Button appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${s.name}`} onClick={() => setEditing({ store: s })} />
                </Tooltip>
                <Tooltip content="Delete" relationship="description" withArrow>
                  <Button appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)} />
                </Tooltip>
              </div>
            }
          />
        </Card>
      )}
    />
  );
};

export default StoresPage;
