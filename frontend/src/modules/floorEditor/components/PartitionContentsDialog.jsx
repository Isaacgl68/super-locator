import React, { useEffect, useRef, useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, SearchBox, Spinner, Text,
  makeStyles, mergeClasses, shorthands, tokens,
} from '@fluentui/react-components';
import {
  AddRegular, BoxRegular, CheckmarkRegular, ChevronDownRegular, ChevronRightRegular, DismissRegular,
} from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { Highlight, contentsOf, countText } from '../../categories';
import CatalogPickerStore from '../model/CatalogPickerStore.js';

const INDENT = 24; // px per level = the chevron's width

const useStyles = makeStyles({
  surface: { maxWidth: '960px', width: 'calc(100vw - 48px)' },
  lists: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    gap: tokens.spacingHorizontalL,
    '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  side: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, minWidth: 0 },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: '32px' },
  search: { width: '100%', maxWidth: 'none' },
  list: {
    // the two lists end on the same line: only the left one has a search box above it
    flexGrow: 1,
    flexBasis: 0,
    minHeight: '120px',
    overflowY: 'auto',
    padding: tokens.spacingHorizontalXS,
    borderRadius: tokens.borderRadiusMedium,
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` },
  },
  allList: { flexBasis: 'auto', flexGrow: 0, height: 'min(52vh, 480px)' },
  row: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    minHeight: '30px',
    paddingInlineEnd: tokens.spacingHorizontalXS,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  dblClick: { userSelect: 'none' },
  chevron: { minWidth: 'auto', width: `${INDENT}px`, flexShrink: 0, padding: 0 },
  icon: { flexShrink: 0, color: tokens.colorNeutralForeground3 },
  name: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  count: { flexShrink: 0, color: tokens.colorNeutralForeground3 },
  end: { marginInlineStart: 'auto', flexShrink: 0 },
  muted: { color: tokens.colorNeutralForeground3 },
  note: { padding: tokens.spacingHorizontalM, color: tokens.colorNeutralForeground3 },
  error: { color: tokens.colorPaletteRedForeground1 },
});

/** The button that picks a row; a picked one keeps it as a checkmark (disabled, but it keeps the focus). */
const AddButton = ({ name, picked, onAdd }) => {
  const styles = useStyles();
  return (
    <Button
      className={styles.end}
      size="small"
      appearance="subtle"
      icon={picked ? <CheckmarkRegular /> : <AddRegular />}
      disabledFocusable={picked}
      title={picked ? 'Selected' : 'Add'}
      aria-label={picked ? `${name} is selected` : `Add ${name}`}
      onClick={onAdd}
    />
  );
};

/** Double-click on a row (not on its buttons) = its main button. */
const onRowDoubleClick = (fn) => (e) => { if (!e.target.closest('button')) fn(); };

/**
 * Left: a category and, once opened, what is in it (loaded then). The inner function has another name on purpose: a
 * <CategoryNode> in it must be the observer, not the plain function.
 */
const CategoryNode = observer(function CategoryNodeView({ picker, node, above }) {
  const styles = useStyles();
  const { query } = picker;
  const contents = contentsOf(node, picker.open);
  const inside = [...above, node];
  const indent = above.length * INDENT;
  const count = countText(node);
  const add = () => picker.addCategory(node, above);
  return (
    <>
      <div className={mergeClasses(styles.row, styles.dblClick)} style={{ paddingInlineStart: indent }} role="listitem"
        aria-level={above.length + 1} onDoubleClick={onRowDoubleClick(add)}>
        {contents.canToggle ? (
          <Button
            className={styles.chevron}
            size="small"
            appearance="transparent"
            icon={contents.isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
            aria-expanded={contents.isOpen}
            aria-label={`${contents.isOpen ? 'Collapse' : 'Expand'} ${node.name}`}
            onClick={() => picker.toggle(node.id)}
          />
        ) : <span className={styles.chevron} />}
        <Text className={styles.name} weight={above.length === 0 ? 'semibold' : 'regular'} title={node.name}>
          <Highlight text={node.name} query={query} />
        </Text>
        {count && <Text size={200} className={styles.count}>{count}</Text>}
        <AddButton name={node.name} picked={picker.categoryIds.has(node.id)} onAdd={add} />
      </div>
      {contents.children.map((c) => <CategoryNode key={c.id} picker={picker} node={c} above={inside} />)}
      {contents.products.map((p) => <ProductNode key={`product-${p.id}`} picker={picker} product={p} above={inside} />)}
      {(contents.loading || contents.error) && (
        <div className={styles.row} style={{ paddingInlineStart: indent + 2 * INDENT }}>
          {contents.error
            ? <Text size={200} className={styles.error}>Could not load: {contents.error}</Text>
            : <Spinner size="extra-tiny" label="Loading..." />}
        </div>
      )}
    </>
  );
});

/** Left: a product. */
const ProductNode = observer(function ProductNode({ picker, product, above }) {
  const styles = useStyles();
  const add = () => picker.addProduct(product, above);
  return (
    <div className={mergeClasses(styles.row, styles.dblClick)} style={{ paddingInlineStart: (above.length + 1) * INDENT }}
      role="listitem" aria-level={above.length + 1} onDoubleClick={onRowDoubleClick(add)}>
      <BoxRegular className={styles.icon} />
      <Text className={styles.name} title={product.name}><Highlight text={product.name} query={picker.query} /></Text>
      <AddButton name={product.name} picked={picker.productIds.has(product.id)} onAdd={add} />
    </div>
  );
});

/** Right: one row; `muted` = not picked itself, only shows where the picked ones in it are. */
const PickedRow = ({ name, depth, product, muted, onRemove }) => {
  const styles = useStyles();
  const label = muted ? `Remove everything in ${name}` : `Remove ${name}`;
  return (
    <div className={mergeClasses(styles.row, !muted && styles.dblClick)} role="listitem" aria-level={depth + 1}
      style={{ paddingInlineStart: depth * INDENT + 8 }} onDoubleClick={muted ? undefined : onRowDoubleClick(onRemove)}>
      {product && <BoxRegular className={styles.icon} />}
      <Text className={mergeClasses(styles.name, muted && styles.muted)} italic={muted}
        title={muted ? `${name}: not selected itself` : name}>
        {name}
      </Text>
      <Button className={styles.end} size="small" appearance="subtle" icon={<DismissRegular />} title={label} aria-label={label}
        onClick={onRemove} />
    </div>
  );
};

/** Right: a category with what is picked in it. */
const PickedNode = ({ node, depth, onRemoveCategory, onRemoveProduct }) => (
  <>
    <PickedRow name={node.name} depth={depth} muted={!node.picked} onRemove={() => onRemoveCategory(node)} />
    {node.children.map((c) => (
      <PickedNode key={c.id} node={c} depth={depth + 1} onRemoveCategory={onRemoveCategory} onRemoveProduct={onRemoveProduct} />
    ))}
    {node.products.map((p) => (
      <PickedRow key={`product-${p.id}`} name={p.name} depth={depth + 1} product onRemove={() => onRemoveProduct(p)} />
    ))}
  </>
);

/**
 * Popup to pick what a partition holds, as two lists: the store type's categories, sub-categories and products on the
 * left, the picked ones on the right. Mount it only while open: it starts from the partition on mount.
 * @param {string} name the partition's name, for the title
 * @param {string} sectorId the store type whose tree is offered
 * @param {{ categoryIds: string[], productIds: string[] }} partition
 * @param {{ categories: Map<string, object>, products: Map<string, object> }} catalog names of what it holds now
 * @param {(selection: { categoryIds: string[], productIds: string[] }, known: object) => void} onApply known = `catalog`
 *   with the newly picked ones added
 * @param {() => void} onClose
 */
const PartitionContentsDialog = observer(function PartitionContentsDialog({
  name, sectorId, partition, catalog, onApply, onClose,
}) {
  const styles = useStyles();
  const [picker] = useState(() => new CatalogPickerStore(sectorId, partition, catalog));
  const pickedList = useRef(null);
  useEffect(() => {
    picker.roots.load();
    return () => picker.dispose();
  }, [picker]);

  const { rows, error, found, pickedTree, count } = picker;
  // the clicked button goes away with its row: keep the keyboard focus in the list
  const removing = (fn) => (arg) => { fn(arg); pickedList.current?.focus(); };
  const removeProduct = removing(picker.removeProduct);

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => { if (!d.open) onClose(); }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>Categories and products in {name}</DialogTitle>
          <DialogContent className={styles.lists}>
            <div className={styles.side}>
              <div className={styles.head}><Text weight="semibold">All</Text></div>
              <SearchBox className={styles.search} placeholder="Search categories and products"
                aria-label="Search categories and products" value={picker.query} onChange={(_, d) => picker.setQuery(d.value)} />
              <div className={mergeClasses(styles.list, styles.allList)} role="list" aria-label="All categories and products">
                {error && (
                  <div className={mergeClasses(styles.note, styles.error)}>
                    Could not load: {error}{' '}
                    <Button size="small" onClick={() => (picker.query.trim() ? picker.results : picker.roots).load()}>Try again</Button>
                  </div>
                )}
                {!rows && !error && <Spinner size="tiny" label="Loading..." className={styles.note} />}
                {rows?.map((r) => <CategoryNode key={r.id} picker={picker} node={r} above={[]} />)}
                {rows?.length === 0 && (
                  <div className={styles.note}>{found ? 'Nothing matches the search.' : 'This store type has no categories.'}</div>
                )}
                {found?.truncated && <div className={styles.note}>There are more matches: type more to narrow the search.</div>}
              </div>
            </div>
            <div className={styles.side}>
              <div className={styles.head}>
                <Text weight="semibold" role="status">Selected ({count})</Text>
                <Button size="small" appearance="subtle" disabled={count === 0} onClick={removing(picker.removeAll)}>Remove all</Button>
              </div>
              <div ref={pickedList} tabIndex={-1} className={styles.list} role="list" aria-label="Selected categories and products">
                {count === 0 && <div className={styles.note}>Nothing selected. Add from the list with + or a double-click.</div>}
                {pickedTree.roots.map((r) => (
                  <PickedNode key={r.id} node={r} depth={0} onRemoveCategory={removing(picker.removeCategory)} onRemoveProduct={removeProduct} />
                ))}
                {pickedTree.products.map((p) => (
                  <PickedRow key={`product-${p.id}`} name={p.name} depth={0} product onRemove={() => removeProduct(p)} />
                ))}
              </div>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>Cancel</Button>
            <Button appearance="primary" onClick={() => { onApply(picker.selection, picker.known); onClose(); }}>Apply</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
});

export default PartitionContentsDialog;
