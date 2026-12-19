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
import { AddRegular, DismissRegular, GridRegular, TableRegular, TagMultipleRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import ListPage from '../../shared/ListPage.jsx';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import CategoryActions from './CategoryActions.jsx';
import CategoryDialog from './CategoryDialog.jsx';
import CategoryTable from './CategoryTable.jsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.jsx';
import Highlight from './Highlight.jsx';
import { SHOW, SORTS } from './CategoriesStore.js';

// Grouped table (default) or a card per top-level category.
const VIEWS = [
  { value: 'table', label: 'Grouped table', icon: <TableRegular /> },
  { value: 'cards', label: 'Cards', icon: <GridRegular /> },
];

const useStyles = makeStyles({
  icon: { fontSize: '32px', color: tokens.colorBrandForeground1 },
  search: { width: '240px' },
  dropdown: { minWidth: '220px' },
  actions: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM },
  typeLabel: { color: tokens.colorNeutralForeground2 },
  tree: { listStyleType: 'none', margin: 0, paddingInlineStart: 0 },
  subTree: {
    listStyleType: 'none',
    margin: 0,
    paddingInlineStart: tokens.spacingHorizontalXL,
    borderInlineStartWidth: tokens.strokeWidthThin,
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: tokens.colorNeutralStroke2,
    marginInlineStart: tokens.spacingHorizontalS,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: tokens.spacingHorizontalS,
    paddingInlineStart: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
  },
});

const subText = (n) => (n === 0 ? 'No sub-categories' : n === 1 ? '1 sub-category' : `${n} sub-categories`);


/**
 * Admin: the item categories of one store type (retail sector; Supermarket first).
 * Two views of the same tree: a table grouped by top-level category (default) or a
 * card per top-level category. Search, filter, sort, add/edit in a popup, delete
 * after confirming. All its state is in `rootStore.categories` (CategoriesStore.js).
 */
const CategoriesPage = observer(function CategoriesPage() {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  const { query } = store;

  // Load on every visit; the last tree (and filters) stay shown meanwhile.
  useEffect(() => { store.load(); }, [store]);

  const handlers = { onAddSub: store.openAddSub, onEdit: store.openEdit, onDelete: store.openDelete };

  const toolbar = (
    <>
      <Field label="Search">
        <SearchBox
          className={styles.search}
          placeholder="Category or sub-category..."
          value={query}
          onChange={(_, d) => store.setQuery(d.value)}
        />
      </Field>
      <Field label="Show">
        <Dropdown
          className={styles.dropdown}
          selectedOptions={[store.show]}
          value={SHOW[store.show]}
          onOptionSelect={(_, d) => d.optionValue && store.setShow(d.optionValue)}
        >
          {Object.entries(SHOW).map(([id, label]) => <Option key={id} value={id}>{label}</Option>)}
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
          {Object.entries(SORTS).map(([id, s]) => <Option key={id} value={id}>{s.label}</Option>)}
        </Dropdown>
      </Field>
    </>
  );

  // Cards view: the sub-categories of a card as an indented list.
  const subTree = (nodes, className) => nodes.length > 0 && (
    <ul className={className}>
      {nodes.map((n) => (
        <li key={n.id}>
          <div className={styles.row}>
            <Text weight={n.match ? 'semibold' : 'regular'}>
              <Highlight text={n.name} query={query} />
            </Text>
            <CategoryActions category={n} size="small" {...handlers} />
          </div>
          {subTree(n.children, styles.subTree)}
        </li>
      ))}
    </ul>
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
            <Dropdown
              className={styles.dropdown}
              aria-label="Store type"
              selectedOptions={[store.sectorId]}
              value={store.sectors.find((t) => t.id === store.sectorId)?.name ?? store.sectorId}
              onOptionSelect={(_, d) => d.optionValue && store.setSectorId(d.optionValue)}
            >
              {store.sectors.map((t) => <Option key={t.id} value={t.id}>{t.name}</Option>)}
            </Dropdown>
            <SegmentedToggle label="View" options={VIEWS} value={store.view} onChange={store.setView} iconOnly />
            <Button appearance="primary" icon={<AddRegular />} disabled={!store.isCurrent} onClick={store.openAdd}>
              Add category
            </Button>
          </div>
        )}
        toolbar={toolbar}
        renderList={store.view === 'table'
          ? (roots) => <CategoryTable roots={roots} query={query} {...handlers} />
          : undefined}
        renderRow={(c) => (
          <Card key={c.id}>
            <CardHeader
              image={<TagMultipleRegular className={styles.icon} />}
              header={(
                <Text weight="semibold">
                  <Highlight text={c.name} query={query} />
                </Text>
              )}
              description={<Text size={200}>{subText(c.total)}</Text>}
              action={<CategoryActions category={c} {...handlers} />}
            />
            {subTree(c.children, styles.tree)}
          </Card>
        )}
      />
      {store.editing && (
        <CategoryDialog
          category={store.editing.category}
          parentId={store.editing.parentId}
          sector={store.loadedSector}
          categories={store.categories}
          onSave={store.saveCategory}
          onClose={store.closeDialogs}
        />
      )}
      {store.deleting && (
        <DeleteCategoryDialog category={store.deleting} onConfirm={store.deleteCategory} onClose={store.closeDialogs} />
      )}
    </>
  );
});

export default CategoriesPage;
