import React, { useCallback, useState } from 'react';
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
import Api from '../../shared/api.js';
import ListPage from '../../shared/ListPage.jsx';
import SegmentedToggle from '../../shared/SegmentedToggle.jsx';
import CategoryActions from './CategoryActions.jsx';
import CategoryDialog from './CategoryDialog.jsx';
import CategoryTable from './CategoryTable.jsx';
import DeleteCategoryDialog from './DeleteCategoryDialog.jsx';
import Highlight from './Highlight.jsx';
import { buildTree, byName, filterTree } from './tree.js';

const DEFAULT_SECTOR = 'supermarket';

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

// Top-level categories: by name, or the biggest trees first.
const SORTS = {
  name: { label: 'Name', compare: byName },
  size: { label: 'Most sub-categories', compare: (a, b) => b.total - a.total || byName(a, b) },
};
const DEFAULT_SORT = 'name';
const SHOW = {
  all: 'All',
  with: 'With sub-categories',
  without: 'Without sub-categories',
};

/**
 * Admin: the item categories of one store type (retail sector; Supermarket first).
 * Two views of the same tree: a table grouped by top-level category (default) or a
 * card per top-level category. Search, filter, sort, add/edit in a popup, delete
 * after confirming.
 */
const CategoriesPage = () => {
  const styles = useStyles();
  const [sectorId, setSectorId] = useState(DEFAULT_SECTOR);
  const [view, setView] = useState('table');
  const [editing, setEditing] = useState(null); // { category: null (add) | category, parentId } while the popup is open
  const [deleting, setDeleting] = useState(null); // the category whose delete is being confirmed
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('all');
  const [sortBy, setSortBy] = useState(DEFAULT_SORT);

  // The selected type's categories (flat, for the dialogs) and tree, plus all types.
  const load = useCallback(async (signal) => {
    const [sectors, categories] = await Promise.all([
      Api.getRetailSectors(signal),
      Api.getCategories(sectorId, signal),
    ]);
    return { sectorId, sectors, categories, roots: buildTree(categories) };
  }, [sectorId]);

  const shownRows = (roots) => filterTree(roots, query)
    .filter((r) => show === 'all' || (show === 'with') === (r.childCount > 0))
    .sort(SORTS[sortBy].compare);

  const filtered = query.trim() !== '' || show !== 'all';

  const handlers = {
    onAddSub: (c) => setEditing({ category: null, parentId: c.id }),
    onEdit: (c) => setEditing({ category: c }),
    onDelete: (c) => setDeleting(c),
  };

  const toolbar = () => (
    <>
      <Field label="Search">
        <SearchBox
          className={styles.search}
          placeholder="Category or sub-category..."
          value={query}
          onChange={(_, d) => setQuery(d.value)}
        />
      </Field>
      <Field label="Show">
        <Dropdown
          className={styles.dropdown}
          selectedOptions={[show]}
          value={SHOW[show]}
          onOptionSelect={(_, d) => d.optionValue && setShow(d.optionValue)}
        >
          {Object.entries(SHOW).map(([id, label]) => <Option key={id} value={id}>{label}</Option>)}
        </Dropdown>
      </Field>
      {filtered && (
        <Button appearance="subtle" icon={<DismissRegular />} onClick={() => { setQuery(''); setShow('all'); }}>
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
    <ListPage
      title="Categories"
      countLabel="top-level categories"
      load={load}
      reloadKey={reloadKey}
      actions={(data) => {
        const sector = data.sectors.find((t) => t.id === data.sectorId) ?? { id: data.sectorId, name: data.sectorId };
        return (
          <div className={styles.actions}>
            <Text className={styles.typeLabel}>Store type</Text>
            <Dropdown
              className={styles.dropdown}
              aria-label="Store type"
              selectedOptions={[sectorId]}
              value={data.sectors.find((t) => t.id === sectorId)?.name ?? sectorId}
              onOptionSelect={(_, d) => d.optionValue && setSectorId(d.optionValue)}
            >
              {data.sectors.map((t) => <Option key={t.id} value={t.id}>{t.name}</Option>)}
            </Dropdown>
            <SegmentedToggle label="View" options={VIEWS} value={view} onChange={setView} iconOnly />
            <Button
              appearance="primary"
              icon={<AddRegular />}
              disabled={data.sectorId !== sectorId}
              onClick={() => setEditing({ category: null, parentId: null })}
            >
              Add category
            </Button>
            {editing && (
              <CategoryDialog
                category={editing.category}
                parentId={editing.parentId}
                sector={sector}
                categories={data.categories}
                onSaved={() => { setEditing(null); reload(); }}
                onClose={() => setEditing(null)}
              />
            )}
            {deleting && (
              <DeleteCategoryDialog
                category={deleting}
                onDeleted={() => { setDeleting(null); reload(); }}
                onClose={() => setDeleting(null)}
              />
            )}
          </div>
        );
      }}
      rowsOf={(d) => d.roots}
      toolbar={toolbar}
      shownRows={shownRows}
      renderList={view === 'table'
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
  );
};

export default CategoriesPage;
