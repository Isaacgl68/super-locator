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
import ChainActions from './ChainActions.jsx';
import ChainDialog from './ChainDialog.jsx';
import ChainTable from './ChainTable.jsx';
import DeleteChainDialog from './DeleteChainDialog.jsx';
import { SORTS } from './ChainsStore.js';

const useStyles = makeStyles({
  search: { width: '220px', '@media (max-width: 640px)': { width: '100%', maxWidth: 'none' } },
  actions: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
});

// A plain table (default) or cards.
const VIEWS = [
  { value: 'table', label: 'Table', icon: <TableRegular /> },
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
];

const storesText = (n) => (n === 1 ? '1 store' : `${n} stores`);

/**
 * Admin: the list of retail chains (Shufersal, IKEA...) as a table (default) or cards:
 * sort by name/type, filter by name and type, add/edit in a popup, delete after confirming.
 * All its state is in `rootStore.chains` (ChainsStore.js).
 */
const ChainsPage = observer(function ChainsPage() {
  const styles = useStyles();
  const card = useCardStyles();
  const { chains: store } = useRootStore();

  // Load on every visit; the last list (and filters) stay shown meanwhile.
  useEffect(() => { store.load(); }, [store]);

  const handlers = { onEdit: store.openEdit, onDelete: store.openDelete };
  const { sectors, sectorIds } = store;
  const selectedNames = sectors.filter((t) => sectorIds.includes(t.id)).map((t) => t.name).join(', ');

  const toolbar = (
    <>
      <SearchBox
        className={styles.search}
        aria-label="Search by name"
        placeholder="Chain name..."
        value={store.query}
        onChange={(_, d) => store.setQuery(d.value)}
      />
      <ToolbarDropdown
        wide
        label="Type"
        text={selectedNames || 'All types'}
        multiselect
        selectedOptions={sectorIds}
        onOptionSelect={(_, d) => store.setSectorIds(d.selectedOptions)}
      >
        {sectors.map((t) => (
          <Option key={t.id} value={t.id} text={t.name} disabled={t.chainCount === 0 && !sectorIds.includes(t.id)}>
            {`${t.name} (${t.chainCount})`}
          </Option>
        ))}
      </ToolbarDropdown>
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
        title="Chains"
        rows={store.rows}
        shown={store.shownRows}
        error={store.error}
        actions={(
          <div className={styles.actions}>
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly quiet />
            <Button appearance="primary" icon={<AddRegular />} onClick={store.openAdd}>
              Add chain
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table' ? (chains) => <ChainTable chains={chains} {...handlers} /> : undefined}
        renderRow={(c) => (
          <div key={c.id} className={card.card}>
            <div className={card.head}>
              <Text weight="semibold" className={card.name}>{c.name}</Text>
              <div className={card.actions}><ChainActions chain={c} size="small" {...handlers} /></div>
            </div>
            <Text size={200}>{c.sectorName}</Text>
            <div className={mergeClasses(card.foot, card.muted)}><Text size={200}>{storesText(c.storeCount)}</Text></div>
          </div>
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
