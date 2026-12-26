import React from 'react';
import { observer } from 'mobx-react';
import {
  Button, Popover, PopoverSurface, PopoverTrigger, SearchBox, Spinner, Text, makeStyles, mergeClasses, tokens,
} from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { BoxRegular, ChevronDownRegular, ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';
import Highlight from '../categories/Highlight.jsx';
import { contentsOf } from '../categories/tree.js';
import { useRootStore } from '../../state/RootStoreContext.js';

const PHONE = '@media (max-width: 640px)';
const INDENT = 24; // px per level = the chevron's width

const useStyles = makeStyles({
  trigger: { justifyContent: 'space-between', width: '100%', height: '40px', [PHONE]: { paddingInline: '10px' }, fontWeight: tokens.fontWeightRegular },
  triggerText: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  placeholder: { color: tokens.colorNeutralForeground3 },
  long: { [PHONE]: { display: 'none' } },
  short: { display: 'none', [PHONE]: { display: 'inline' } },
  surface: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    boxSizing: 'border-box',
    width: 'min(420px, calc(100vw - 32px))',
    padding: tokens.spacingHorizontalM,
  },
  search: { width: '100%', maxWidth: 'none' },
  list: { height: 'min(50vh, 420px)', overflowY: 'auto' },
  row: { display: 'flex', alignItems: 'center' },
  chevron: { minWidth: 'auto', width: `${INDENT}px`, flexShrink: 0, padding: 0 },
  pick: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'flex-start',
    textAlign: 'start',
    fontWeight: tokens.fontWeightRegular,
    paddingInline: tokens.spacingHorizontalXS,
  },
  top: { fontWeight: tokens.fontWeightSemibold },
  name: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  note: { padding: tokens.spacingHorizontalM, color: tokens.colorNeutralForeground3 },
  error: { color: tokens.colorPaletteRedForeground1 },
});

/** The button that picks a category or product. */
const PickButton = observer(function PickButton({ type, node, above, icon }) {
  const styles = useStyles();
  const { floorPlan: store, floorEditor } = useRootStore();
  const picked = floorEditor.finding?.type === type && floorEditor.finding.id === node.id;
  return (
    <Button
      className={mergeClasses(styles.pick, above.length === 0 && styles.top)}
      size="small"
      appearance={picked ? 'primary' : 'subtle'}
      icon={icon}
      title={node.name}
      onClick={() => store.select({ type, id: node.id, name: node.name, above })}
    >
      <span className={styles.name}><Highlight text={node.name} query={store.tree.query} /></span>
    </Button>
  );
});

/**
 * A category and, once opened, what is in it (loaded then), without what isn't on the floor. The inner function has another name on purpose: a
 * <CategoryNode> in it must be the observer, not the plain function.
 */
const CategoryNode = observer(function CategoryNodeView({ node, above }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { floorPlan: { tree, onFloor } } = useRootStore();
  const closedIcon = i18n.dir() === 'rtl' ? <ChevronLeftRegular /> : <ChevronRightRegular />;
  const contents = contentsOf(node, tree.open);
  const inside = [...above, { id: node.id, name: node.name }];
  const indent = above.length * INDENT;
  return (
    <>
      <div className={styles.row} style={{ paddingInlineStart: indent }} role="listitem" aria-level={above.length + 1}>
        {contents.canToggle ? (
          <Button
            className={styles.chevron}
            size="small"
            appearance="transparent"
            icon={contents.isOpen ? <ChevronDownRegular /> : closedIcon}
            aria-expanded={contents.isOpen}
            aria-label={t(contents.isOpen ? 'floorPlan.collapse' : 'floorPlan.expand', { name: node.name })}
            onClick={() => tree.toggle(node.id)}
          />
        ) : <span className={styles.chevron} />}
        <PickButton type="category" node={node} above={above} />
      </div>
      {onFloor('category', contents.children, inside, !contents.isOpen).map((c) => <CategoryNode key={c.id} node={c} above={inside} />)}
      {onFloor('product', contents.products, inside).map((p) => (
        <div key={`product-${p.id}`} className={styles.row} style={{ paddingInlineStart: indent + 2 * INDENT }}
          role="listitem" aria-level={above.length + 2}>
          <PickButton type="product" node={p} above={inside} icon={<BoxRegular />} />
        </div>
      ))}
      {(contents.loading || contents.error) && (
        <div className={styles.row} style={{ paddingInlineStart: indent + 2 * INDENT }}>
          {contents.error
            ? <Text size={200} className={styles.error}>{t('common.couldNotLoad', { error: contents.error })}</Text>
            : <Spinner size="extra-tiny" label={t('common.loading')} />}
        </div>
      )}
    </>
  );
});

/** Drop-down with the tree of categories, sub-categories and products that are on the shown floor, with a search field. */
const CatalogDropdown = observer(function CatalogDropdown() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorPlan: store, floorEditor } = useRootStore();
  const { tree } = store;
  const { error, found } = tree;
  const rows = tree.rows && store.onFloor('category', tree.rows, [], true);
  const { finding } = floorEditor;
  return (
    <Popover open={store.isPickerOpen} onOpenChange={(_, d) => store.setPickerOpen(d.open)} positioning="below-start" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button className={styles.trigger} size="large" icon={<ChevronDownRegular />} iconPosition="after">
          <span className={mergeClasses(styles.triggerText, !finding && styles.placeholder)}>
            {finding?.name ?? (
              <>
                <span className={styles.long}>{t('floorPlan.find')}</span>
                <span className={styles.short}>{t('floorPlan.findShort')}</span>
              </>
            )}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverSurface className={styles.surface} aria-label={t('floorPlan.find')}>
        <SearchBox className={styles.search} placeholder={t('floorPlan.search')} input={{ dir: 'auto' }}
          aria-label={t('floorPlan.search')} dismiss={{ 'aria-label': t('common.clear') }} value={tree.query} onChange={(_, d) => tree.setQuery(d.value)} />
        <div className={styles.list} role="list" aria-label={t('floorPlan.list')}>
          {error && (
            <div className={mergeClasses(styles.note, styles.error)}>
              {t('common.couldNotLoad', { error })} <Button size="small" onClick={tree.load}>{t('common.tryAgain')}</Button>
            </div>
          )}
          {!rows && !error && <Spinner size="tiny" label={t('common.loading')} className={styles.note} />}
          {rows?.map((r) => <CategoryNode key={r.id} node={r} above={[]} />)}
          {rows?.length === 0 && (
            <div className={styles.note}>{t(found ? 'floorPlan.noMatch' : 'floorPlan.empty')}</div>
          )}
          {found?.truncated && <div className={styles.note}>{t('floorPlan.truncated')}</div>}
        </div>
      </PopoverSurface>
    </Popover>
  );
});

export default CatalogDropdown;
