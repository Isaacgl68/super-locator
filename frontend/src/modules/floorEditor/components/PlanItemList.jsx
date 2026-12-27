import React, { useEffect, useRef } from 'react';
import {
  Caption1,
  Dropdown,
  Option,
  SearchBox,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';

const ALL_TYPES = '';
const SORTS = {
  name: { label: 'Name', compare: (a, b) => a.label.localeCompare(b.label) },
  type: { label: 'Type', compare: (a, b) => a.typeName.localeCompare(b.typeName) || a.label.localeCompare(b.label) },
  position: { label: 'Position', compare: (a, b) => a.item.y - b.item.y || a.item.x - b.item.x },
};

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    flex: 1,
    minHeight: 0,
  },
  filters: {
    display: 'flex',
    columnGap: tokens.spacingHorizontalS,
  },
  search: { maxWidth: 'none', width: '100%' },
  // Fluent's Dropdown has a 250px min width: share the row instead.
  dropdown: { minWidth: 0, flex: 1 },
  // A long type name is cut with "…" (the button's text column may shrink below its content).
  dropdownButton: { gridTemplateColumns: '[content] minmax(0, 1fr) [icon] auto' },
  ellipsis: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  count: { color: tokens.colorNeutralForeground3 },
  list: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    margin: 0,
    padding: 0,
    listStyle: 'none',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    width: '100%',
    paddingBlock: '6px',
    paddingInline: tokens.spacingHorizontalS,
    border: 'none',
    borderLeft: '3px solid transparent',
    backgroundColor: 'transparent',
    textAlign: 'start',
    cursor: 'pointer',
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground1,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
    ':focus-visible': {
      outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '-2px',
    },
  },
  // Same colors as the selected tab of the panel.
  rowSelected: {
    backgroundColor: tokens.colorBrandBackground2,
    borderLeftColor: tokens.colorBrandStroke1,
    ':hover': { backgroundColor: tokens.colorBrandBackground2 },
  },
  swatch: {
    width: '12px',
    height: '12px',
    flexShrink: 0,
    borderRadius: tokens.borderRadiusSmall,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
  },
  name: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  unnamed: { fontStyle: 'italic', color: tokens.colorNeutralForeground3 },
  type: {
    flexShrink: 0,
    maxWidth: '45%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: tokens.colorNeutralForeground3,
  },
  empty: {
    padding: tokens.spacingHorizontalM,
    textAlign: 'center',
    color: tokens.colorNeutralForeground3,
  },
});

/**
 * All plan items of the floor, with a text filter, a type filter and a sort.
 * Clicking a row selects the item (and pans the canvas to it when it's off screen);
 * an item selected on the canvas is highlighted and scrolled into view.
 * @param {{ query: string, type: string, sort: string }} filter kept by the parent so it survives tab switches
 * @param {(filter) => void} onFilterChange
 */
const PlanItemList = observer(function PlanItemList({ filter, onFilterChange }) {
  const store = useFloorEditorStore();
  const styles = useStyles();
  const listRef = useRef(null);
  const types = store.floorItemTypes;
  const set = (patch) => onFilterChange({ ...filter, ...patch });

  const rows = store.planItems.map((item) => {
    const typeName = types[item.type]?.name ?? item.type ?? '';
    return { item, typeName, label: item.name?.trim() || '', color: types[item.type]?.color };
  });
  // Type filter offers only the types used on this floor.
  const usedTypes = [...new Map(rows.map((r) => [r.item.type, r.typeName])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));

  const q = filter.query.trim().toLowerCase();
  const shown = rows
    .filter((r) => filter.type === ALL_TYPES || r.item.type === filter.type)
    .filter((r) => !q || r.label.toLowerCase().includes(q) || r.typeName.toLowerCase().includes(q))
    .sort(SORTS[filter.sort].compare);

  const selectedId = store.selectedItemId;
  useEffect(() => {
    if (selectedId == null) return;
    listRef.current
      ?.querySelector(`[data-item-id="${CSS.escape(String(selectedId))}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const pick = (item) => {
    store.setSelectedItem(item);
    store.revealItems([item.id]);
  };

  const typeLabel = filter.type === ALL_TYPES ? 'All types' : (types[filter.type]?.name ?? filter.type);

  return (
    <div className={styles.root}>
      <SearchBox
        size="small"
        className={styles.search}
        placeholder="Search name or type"
        value={filter.query}
        onChange={(e, data) => set({ query: data.value })}
      />
      <div className={styles.filters}>
        <Dropdown
          size="small"
          className={styles.dropdown}
          button={{ className: styles.dropdownButton, children: <span className={styles.ellipsis}>{typeLabel}</span> }}
          aria-label="Filter by type"
          value={typeLabel}
          selectedOptions={[filter.type]}
          onOptionSelect={(e, data) => set({ type: data.optionValue ?? ALL_TYPES })}
        >
          <Option value={ALL_TYPES} text="All types">All types</Option>
          {usedTypes.map(([id, name]) => <Option key={id} value={id} text={name}>{name}</Option>)}
        </Dropdown>
        <Dropdown
          size="small"
          className={styles.dropdown}
          button={{ className: styles.dropdownButton }}
          aria-label="Sort by"
          value={`Sort: ${SORTS[filter.sort].label}`}
          selectedOptions={[filter.sort]}
          onOptionSelect={(e, data) => set({ sort: data.optionValue })}
        >
          {Object.entries(SORTS).map(([id, s]) => <Option key={id} value={id} text={s.label}>{s.label}</Option>)}
        </Dropdown>
      </div>
      <Caption1 className={styles.count}>
        {shown.length === rows.length ? `${rows.length} items` : `${shown.length} of ${rows.length} items`}
      </Caption1>
      <ul className={styles.list} ref={listRef} aria-label="Floor items">
        {shown.map(({ item, typeName, label, color }) => {
          const isSelected = item.id === selectedId;
          return (
            <li key={item.id}>
              <button
                type="button"
                data-item-id={item.id}
                aria-current={isSelected ? 'true' : undefined}
                className={mergeClasses(styles.row, isSelected && styles.rowSelected)}
                onClick={() => pick(item)}
              >
                <span className={styles.swatch} style={{ backgroundColor: color }} />
                <span className={mergeClasses(styles.name, !label && styles.unnamed)}>{label || 'Unnamed'}</span>
                <span className={styles.type}>{typeName}</span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className={styles.empty}>
            <Caption1>{rows.length ? 'No items match the filter.' : 'No items on this floor yet.'}</Caption1>
          </li>
        )}
      </ul>
    </div>
  );
});

export default PlanItemList;
