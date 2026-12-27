import React, { useEffect } from 'react';
import { observer } from 'mobx-react';
import {
  Button,
  Field,
  Option,
  SearchBox,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { AddRegular, DismissRegular, GridRegular, TableRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import ListPage from '../../shared/ListPage.jsx';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import ToolbarDropdown from '../../shared/ToolbarDropdown.jsx';
import CategoryCard from './CategoryCard.jsx';
import CategoryDialog from './CategoryDialog.jsx';
import CategoryTable from './CategoryTable.jsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.jsx';
import DeleteProductDialog from './DeleteProductDialog.jsx';
import ProductDialog from './ProductDialog.jsx';
import { SHOW, SORTS } from './CategoriesStore.js';

// Grouped table (default) or a card per top-level category.
const VIEWS = [
  { value: 'table', label: 'Grouped table', icon: <TableRegular /> },
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
];

const useStyles = makeStyles({
  search: { width: '300px', '@media (max-width: 640px)': { width: '100%', maxWidth: 'none' } },
  actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', rowGap: tokens.spacingVerticalS, columnGap: tokens.spacingHorizontalM },
  typeLabel: { color: tokens.colorNeutralForeground2 },
});

/**
 * Admin: the item categories of one store type (retail sector; Supermarket first).
 * Two views of the same tree: a table grouped by top-level category (default) or a
 * card per top-level category, loaded level by level as categories are opened. Search, filter, sort, add/edit in a popup, delete
 * after confirming. All its state is in `rootStore.categories` (CategoriesStore.js).
 */
const CategoriesPage = observer(function CategoriesPage() {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  const { query } = store;

  // Load on every visit; the last tree (and filters) stay shown meanwhile.
  useEffect(() => { store.load(); }, [store]);

  const toolbar = (
    <>
      <Field
        className={styles.search}
        validationState={store.searchError ? 'error' : 'none'}
        validationMessage={store.searchError ? 'Could not search.' : undefined}
        hint={store.found?.truncated ? 'Not all matches are shown: type more.' : undefined}
      >
        <SearchBox
          aria-label="Search"
          style={{ maxWidth: 'none' }}
          placeholder="Category, sub-category or product..."
          value={query}
          onChange={(_, d) => store.setQuery(d.value)}
        />
      </Field>
      <ToolbarDropdown
        wide
        label="Show"
        text={`Show: ${SHOW[store.show]}`}
        selectedOptions={[store.show]}
        onOptionSelect={(_, d) => d.optionValue && store.setShow(d.optionValue)}
      >
        {Object.entries(SHOW).map(([id, label]) => <Option key={id} value={id}>{label}</Option>)}
      </ToolbarDropdown>
      <ToolbarDropdown
        wide
        label="Sort by"
        text={`Sort: ${SORTS[store.sortBy].label}`}
        selectedOptions={[store.sortBy]}
        onOptionSelect={(_, d) => d.optionValue && store.setSortBy(d.optionValue)}
      >
        {Object.entries(SORTS).map(([id, s]) => <Option key={id} value={id}>{s.label}</Option>)}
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
        title="Categories"
        countLabel="top-level categories"
        rows={store.rows}
        shown={store.shownRows}
        error={store.error}
        actions={(
          <div className={styles.actions}>
            <Text className={styles.typeLabel}>Store type</Text>
            <ToolbarDropdown
              wide
              label="Store type"
              text={store.sectors.find((t) => t.id === store.sectorId)?.name ?? store.sectorId}
              selectedOptions={[store.sectorId]}
              onOptionSelect={(_, d) => d.optionValue && store.setSectorId(d.optionValue)}
            >
              {store.sectors.map((t) => <Option key={t.id} value={t.id}>{t.name}</Option>)}
            </ToolbarDropdown>
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly quiet />
            <Button appearance="primary" icon={<AddRegular />} disabled={!store.isCurrent} onClick={store.openAdd}>
              Add category
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table' ? (roots) => <CategoryTable roots={roots} /> : undefined}
        renderRow={(c) => <CategoryCard key={c.id} node={c} />}
      />
      {store.editing && (
        <CategoryDialog
          category={store.editing.category}
          parentId={store.editing.parentId}
          sector={store.loadedSector}
          categories={store.knownCategories}
          onSave={store.saveCategory}
          onClose={store.closeDialogs}
        />
      )}
      {store.deleting && (
        <DeleteCategoryDialog category={store.deleting} onConfirm={store.deleteCategory} onClose={store.closeDialogs} />
      )}
      {store.editingProduct && (
        <ProductDialog
          product={store.editingProduct.product}
          categoryId={store.editingProduct.categoryId}
          sector={store.loadedSector}
          categories={store.knownCategories}
          onSave={store.saveProduct}
          onClose={store.closeDialogs}
        />
      )}
      {store.deletingProduct && (
        <DeleteProductDialog product={store.deletingProduct} onConfirm={store.deleteProduct} onClose={store.closeDialogs} />
      )}
    </>
  );
});

export default CategoriesPage;
