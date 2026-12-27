import React, { useEffect } from 'react';
import { observer } from 'mobx-react';
import {
  Button,
  Option,
  SearchBox,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { AddRegular, DismissRegular, GridRegular, TableRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import ListPage from '../../shared/ListPage.jsx';
import useCardStyles from '../../shared/cardStyles.js';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import ToolbarDropdown from '../../shared/ToolbarDropdown.jsx';
import StoreActions from './StoreActions.jsx';
import StoreDialog from './StoreDialog.jsx';
import StoreTable from './StoreTable.jsx';
import DeleteStoreDialog from './DeleteStoreDialog.jsx';
import ProvisionStatus from './ProvisionStatus.jsx';
import { SORTS } from './StoresStore.js';

const useStyles = makeStyles({
  search: { width: '220px', '@media (max-width: 640px)': { width: '100%', maxWidth: 'none' } },
  actions: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
});

// A table grouped by chain (default) or cards.
const VIEWS = [
  { value: 'table', label: 'Table grouped by chain', icon: <TableRegular /> },
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
];

// One multi-select filter (none selected = all).
const MultiFilter = ({ label, placeholder, options, selected, onChange }) => (
  <ToolbarDropdown
    label={label}
    text={options.filter((o) => selected.includes(o.value)).map((o) => o.label).join(', ') || placeholder}
    multiselect
    selectedOptions={selected}
    onOptionSelect={(_, d) => onChange(d.selectedOptions)}
  >
    {options.map((o) => (
      <Option key={o.value} value={o.value} text={o.label}>{`${o.label} (${o.count})`}</Option>
    ))}
  </ToolbarDropdown>
);

/**
 * Admin landing page: the list of stores, as a table grouped by chain (default) or cards. Filter by text/chain/type/city/status, sort,
 * add/edit in a popup, delete after confirming; "Floor plan" opens the store's editor.
 * All its state is in `rootStore.stores` (StoresStore.js).
 */
const StoresPage = observer(function StoresPage() {
  const styles = useStyles();
  const card = useCardStyles();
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
      <SearchBox
        className={styles.search}
        aria-label="Search"
        placeholder="Name, address, city, #..."
        value={store.query}
        onChange={(_, d) => store.setQuery(d.value)}
      />
      <MultiFilter
        label="Chain" placeholder="All chains"
        options={store.chainOptions} selected={store.chainIds} onChange={store.setChainIds}
      />
      <MultiFilter
        label="Type" placeholder="All types"
        options={store.sectorOptions} selected={store.sectorIds} onChange={store.setSectorIds}
      />
      <MultiFilter
        label="City" placeholder="All cities"
        options={store.cityOptions} selected={store.cities} onChange={store.setCities}
      />
      <MultiFilter
        label="Status" placeholder="All statuses"
        options={store.statusOptions} selected={store.statuses} onChange={store.setStatuses}
      />
      <ToolbarDropdown
        wide
        label="Sort by"
        text={`Sort: ${SORTS[store.sortBy].label}`}
        selectedOptions={[store.sortBy]}
        onOptionSelect={(_, d) => d.optionValue && store.setSortBy(d.optionValue)}
      >
        {Object.entries(SORTS).map(([id, s]) => (
          <Option key={id} value={id}>{s.label}</Option>
        ))}
      </ToolbarDropdown>
      {store.filtered && (
        <Button appearance="subtle" icon={<DismissRegular />} onClick={store.clearFilters}>
          Clear filters
        </Button>
      )}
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
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly quiet />
            <Button appearance="primary" icon={<AddRegular />} onClick={store.openAdd}>
              Add store
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table' ? (stores) => <StoreTable stores={stores} {...handlers} /> : undefined}
        renderRow={(s) => (
          <div key={s.id} className={card.card}>
            <div className={card.head}>
              <Text weight="semibold" className={card.name}>{s.name}</Text>
              <div className={card.actions}><StoreActions store={s} size="small" {...handlers} /></div>
            </div>
            <Text size={200}>{s.chainName}, {s.sectorName}</Text>
            <Text size={200} className={card.muted}>{s.address || 'No address'}</Text>
            <div className={mergeClasses(card.foot, card.muted)}>
              <ProvisionStatus status={s.provisionStatus} />
              <Text size={200}>#{s.id}</Text>
            </div>
          </div>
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
