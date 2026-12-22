import React, { useEffect } from 'react';
import { observer } from 'mobx-react';
import {
  Button,
  Card,
  CardHeader,
  Dropdown,
  Field,
  Option,
  SearchBox,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { AddRegular, BuildingShopRegular, DismissRegular, GridRegular, TableRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import ListPage from '../../shared/ListPage.jsx';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import StoreActions from './StoreActions.jsx';
import StoreDialog from './StoreDialog.jsx';
import StoreTable from './StoreTable.jsx';
import DeleteStoreDialog from './DeleteStoreDialog.jsx';
import ProvisionStatusDot from './ProvisionStatusDot.jsx';
import { SORTS } from './StoresStore.js';

const useStyles = makeStyles({
  icon: {
    fontSize: '32px',
    color: tokens.colorBrandForeground1,
  },
  search: { width: '240px' },
  dropdown: { minWidth: '180px' },
  actions: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
  cardTitle: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
});

// Cards (default) or a table grouped by chain.
const VIEWS = [
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
  { value: 'table', label: 'Table grouped by chain', icon: <TableRegular /> },
];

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
 * Admin landing page: the list of stores, as cards (default) or a table grouped by chain. Filter by text/chain/type/city/status, sort,
 * add/edit in a popup, delete after confirming; "Floor plan" opens the store's editor.
 * All its state is in `rootStore.stores` (StoresStore.js).
 */
const StoresPage = observer(function StoresPage() {
  const styles = useStyles();
  const { stores: store, navigation } = useRootStore();

  // Load on every visit; the last list (and filters) stay shown meanwhile.
  useEffect(() => { store.load(); }, [store]);

  const handlers = {
    onOpenFloorEditor: navigation.openFloorEditor,
    onEdit: store.openEdit,
    onDelete: store.openDelete,
  };

  const toolbar = (
    <>
      <Field label="Search">
        <SearchBox
          className={styles.search}
          placeholder="Name, address, city, #..."
          value={store.query}
          onChange={(_, d) => store.setQuery(d.value)}
        />
      </Field>
      <MultiFilter
        label="Chain" placeholder="All chains" className={styles.dropdown}
        options={store.chainOptions} selected={store.chainIds} onChange={store.setChainIds}
      />
      <MultiFilter
        label="Type" placeholder="All types" className={styles.dropdown}
        options={store.sectorOptions} selected={store.sectorIds} onChange={store.setSectorIds}
      />
      <MultiFilter
        label="City" placeholder="All cities" className={styles.dropdown}
        options={store.cityOptions} selected={store.cities} onChange={store.setCities}
      />
      <MultiFilter
        label="Status" placeholder="All statuses" className={styles.dropdown}
        options={store.statusOptions} selected={store.statuses} onChange={store.setStatuses}
      />
      {store.filtered && (
        <Button appearance="subtle" icon={<DismissRegular />} onClick={store.clearFilters}>
          Clear filters
        </Button>
      )}
      <Field label="Sort by">
        <Dropdown
          className={styles.dropdown}
          selectedOptions={[store.sortBy]}
          value={SORTS[store.sortBy].label}
          onOptionSelect={(_, d) => d.optionValue && store.setSortBy(d.optionValue)}
        >
          {Object.entries(SORTS).map(([id, s]) => (
            <Option key={id} value={id}>{s.label}</Option>
          ))}
        </Dropdown>
      </Field>
    </>
  );

  return (
    <>
      <ListPage
        title="Stores"
        rows={store.rows}
        shown={store.shownRows}
        error={store.error}
        actions={(
          <div className={styles.actions}>
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly />
            <Button appearance="primary" icon={<AddRegular />} onClick={store.openAdd}>
              Add store
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table' ? (stores) => <StoreTable stores={stores} {...handlers} /> : undefined}
        renderRow={(s) => (
          <Card key={s.id}>
            <CardHeader
              image={<BuildingShopRegular className={styles.icon} />}
              header={(
                <span className={styles.cardTitle}>
                  <ProvisionStatusDot status={s.provisionStatus} />
                  <Text weight="semibold">{s.name}</Text>
                </span>
              )}
              description={
                <Text size={200}>
                  {[s.chainName, s.sectorName, s.address, `Store #${s.id}`].filter(Boolean).join(' · ')}
                </Text>
              }
              action={<StoreActions store={s} {...handlers} />}
            />
          </Card>
        )}
      />
      {store.editing && (
        <StoreDialog
          store={store.editing.store}
          chains={store.chains}
          sectors={store.sectors}
          onSave={store.saveStore}
          onClose={store.closeDialogs}
        />
      )}
      {store.deleting && (
        <DeleteStoreDialog store={store.deleting} onConfirm={store.deleteStore} onClose={store.closeDialogs} />
      )}
    </>
  );
});

export default StoresPage;
