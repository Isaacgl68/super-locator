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
import { AddRegular, BuildingMultipleRegular, DismissRegular, GridRegular, TableRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import ListPage from '../../shared/ListPage.jsx';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import ChainActions from './ChainActions.jsx';
import ChainDialog from './ChainDialog.jsx';
import ChainTable from './ChainTable.jsx';
import DeleteChainDialog from './DeleteChainDialog.jsx';
import { SORTS } from './ChainsStore.js';

const useStyles = makeStyles({
  icon: {
    fontSize: '32px',
    color: tokens.colorBrandForeground1,
  },
  search: { width: '240px' },
  dropdown: { minWidth: '220px' },
  actions: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
});

// Cards (default) or a plain table.
const VIEWS = [
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
  { value: 'table', label: 'Table', icon: <TableRegular /> },
];

const storesText = (n) => (n === 1 ? '1 store' : `${n} stores`);

/**
 * Admin: the list of retail chains (Shufersal, IKEA...) as cards (default) or a table:
 * sort by name/type, filter by name and type, add/edit in a popup, delete after confirming.
 * All its state is in `rootStore.chains` (ChainsStore.js).
 */
const ChainsPage = observer(function ChainsPage() {
  const styles = useStyles();
  const { chains: store } = useRootStore();

  // Load on every visit; the last list (and filters) stay shown meanwhile.
  useEffect(() => { store.load(); }, [store]);

  const handlers = { onEdit: store.openEdit, onDelete: store.openDelete };
  const { sectors, sectorIds } = store;
  const selectedNames = sectors.filter((t) => sectorIds.includes(t.id)).map((t) => t.name).join(', ');

  const toolbar = (
    <>
      <Field label="Name">
        <SearchBox
          className={styles.search}
          placeholder="Contains..."
          value={store.query}
          onChange={(_, d) => store.setQuery(d.value)}
        />
      </Field>
      <Field label="Type">
        <Dropdown
          className={styles.dropdown}
          multiselect
          placeholder="All types"
          selectedOptions={sectorIds}
          value={selectedNames}
          onOptionSelect={(_, d) => store.setSectorIds(d.selectedOptions)}
        >
          {sectors.map((t) => (
            <Option key={t.id} value={t.id} text={t.name} disabled={t.chainCount === 0 && !sectorIds.includes(t.id)}>
              {`${t.name} (${t.chainCount})`}
            </Option>
          ))}
        </Dropdown>
      </Field>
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
        title="Chains"
        rows={store.rows}
        shown={store.shownRows}
        error={store.error}
        actions={(
          <div className={styles.actions}>
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly />
            <Button appearance="primary" icon={<AddRegular />} onClick={store.openAdd}>
              Add chain
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table' ? (chains) => <ChainTable chains={chains} {...handlers} /> : undefined}
        renderRow={(c) => (
          <Card key={c.id}>
            <CardHeader
              image={<BuildingMultipleRegular className={styles.icon} />}
              header={<Text weight="semibold">{c.name}</Text>}
              description={<Text size={200}>{c.sectorName} · {storesText(c.storeCount)}</Text>}
              action={<ChainActions chain={c} {...handlers} />}
            />
          </Card>
        )}
      />
      {store.editing && (
        <ChainDialog
          chain={store.editing.chain}
          sectors={sectors}
          onSave={store.saveChain}
          onClose={store.closeDialogs}
        />
      )}
      {store.deleting && (
        <DeleteChainDialog chain={store.deleting} onConfirm={store.deleteChain} onClose={store.closeDialogs} />
      )}
    </>
  );
});

export default ChainsPage;
