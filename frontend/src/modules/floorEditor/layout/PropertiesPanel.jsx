import React, { useEffect, useState } from 'react';
import {
  Field,
  Input,
  Caption1,
  Caption1Strong,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  ColumnTripleRegular, CursorClickRegular, GridRegular, ShapesRegular, TableSimpleRegular,
} from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import TypeSelect from '../components/TypeSelect';
import PlanItemList from '../components/PlanItemList';
import PartitionList from '../components/PartitionList';
import { MAX_FLOOR_SIZE } from '../model/constants';
import TabbedPanel from '../../../shared/TabbedPanel';

const SIZE_HINT = `Whole number, 1–${MAX_FLOOR_SIZE}`;
const validSize = (text) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_FLOOR_SIZE;
};

const fmt = (n) => Math.round(n * 100) / 100;

const useStyles = makeStyles({
  root: {
    width: '340px',
    margin: tokens.spacingHorizontalS,
    marginLeft: 0,
  },
  fields: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
  },
  muted: {
    color: tokens.colorNeutralForeground3,
  },
  groupTitle: {
    marginTop: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
  },
  // Items tab: the list on the top half, the selected item on the bottom half.
  split: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  half: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  details: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    // room for focus outlines at the edges
    paddingInline: '2px',
  },
  sectionTitle: {
    marginTop: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalM,
    marginBottom: tokens.spacingVerticalS,
    borderTop: '1px solid #d9dbe3',
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightBold,
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalXL,
    paddingInline: tokens.spacingHorizontalM,
    textAlign: 'center',
  },
  emptyIcon: {
    fontSize: '56px',
    color: '#c9ccd8',
  },
  emptyText: {
    color: '#7c8098',
    fontWeight: tokens.fontWeightSemibold,
  },
});

/** Right panel of the floor editor: a Floor tab and an Items tab (items list + the selected item). */
const PropertiesPanel = () => {
  const store = useFloorEditorStore();
  const styles = useStyles();

  useEffect(() => {
    // Initialize the store if floorData is not set
    if (!store.floorData) {
      store.init();
    }
  }, [store]);

  const sel = store.selectedItem;
  const [rotationDraft, setRotationDraft] = useState(null);
  const [tab, setTab] = useState('floor');
  // Items list filter/sort, kept here so it survives switching tabs.
  const [listFilter, setListFilter] = useState({ query: '', type: '', sort: 'name' });

  // Selecting an item on the canvas shows the items tab.
  const selectedId = store.selectedItemId;
  useEffect(() => {
    // (the Partitions tab stays open: it shows the newly selected item's partitions)
    if (selectedId != null) setTab((t) => (t === 'partitions' ? t : 'items'));
  }, [selectedId]);

  const update = (patch) => store.setFloorData({ ...store.floorData, ...patch });

  // Size fields keep the raw text locally so the user can clear / retype digits;
  // only whole numbers 1..MAX_FLOOR_SIZE are committed to the store.
  const [drafts, setDrafts] = useState({});
  const sizeInvalid = (key) => drafts[key] !== undefined && !validSize(drafts[key]);
  const sizeFieldProps = (key) => ({
    validationState: sizeInvalid(key) ? 'error' : 'none',
    validationMessage: sizeInvalid(key) ? `${SIZE_HINT} (not saved)` : undefined,
  });
  const numberProps = (key) => ({
    type: 'number',
    disabled: !store.editable,
    min: 1,
    max: MAX_FLOOR_SIZE,
    step: 1,
    value: drafts[key] ?? String(store.floorData?.[key] ?? ''),
    onChange: (e, data) => {
      setDrafts((d) => ({ ...d, [key]: data.value }));
      if (validSize(data.value)) update({ [key]: Number(data.value) });
    },
    onBlur: () => setDrafts((d) => {
      const { [key]: _discard, ...rest } = d;
      return rest;
    }),
  });

  const floorTab = (
    <div className={styles.fields}>
      <Field size="small" label="Name">
        <Input size="small"
          disabled={!store.editable}
          value={store.floorData?.name || ''}
          onChange={(e, data) => update({ name: data.value })}
        />
      </Field>
      <Field size="small" label="Width" hint={SIZE_HINT} {...sizeFieldProps('width')}>
        <Input size="small" {...numberProps('width')} />
      </Field>
      <Field size="small" label="Height" hint={SIZE_HINT} {...sizeFieldProps('height')}>
        <Input size="small" {...numberProps('height')} />
      </Field>
    </div>
  );

  const noSelection = (
    <div className={styles.empty}>
      <CursorClickRegular className={styles.emptyIcon} />
      <Text className={styles.emptyText}>
        No item is selected. Pick one from the list or on the floor.
      </Text>
    </div>
  );

  const selectedDetails = sel ? (
    <div className={styles.fields}>
      <Field size="small" label="Name">
        <Input size="small"
          disabled={!store.editable}
          value={sel.name ?? ''}
          onChange={(e, data) => store.updatePlanItem(sel.id, { name: data.value })}
        />
      </Field>
      <Field size="small" label="Type">
        <TypeSelect
          size="small"
          types={store.floorItemTypes}
          value={sel.type}
          disabled={!store.editable}
          onChange={(type) => store.updatePlanItem(sel.id, { type })}
        />
      </Field>
      <Caption1Strong className={styles.groupTitle}>Position (grid units)</Caption1Strong>
      <Field size="small" label="X / Y">
        <Input size="small" value={`${fmt(sel.x)} / ${fmt(sel.y)}`} readOnly />
      </Field>
      <Field size="small" label="Width / Height">
        <Input size="small" value={`${fmt(sel.width)} / ${fmt(sel.height)}`} readOnly />
      </Field>
      <Field size="small" label="Rotation (°)">
        <Input size="small"
          type="number"
          step={15}
          disabled={!store.editable}
          value={rotationDraft ?? String(fmt(sel.rotation))}
          onChange={(e, data) => {
            setRotationDraft(data.value);
            const n = Number(data.value);
            if (data.value !== '' && Number.isFinite(n)) {
              store.rotatePlanItem(sel.id, n);
            }
          }}
          onBlur={() => setRotationDraft(null)}
        />
      </Field>
      <Field size="small" label="Partitions">
        <Input size="small" value={String(sel.partitions?.length ?? 0)} readOnly
          contentAfter={<Text size={200} className={styles.muted}>see the Partitions tab</Text>} />
      </Field>
    </div>
  ) : noSelection;

  // Partitions tab: the selected item's partitions (side by side along its width, left to right).
  const partitionsTab = sel ? (
    <div className={styles.details}>
      <div className={styles.fields}>
        <Text weight="semibold" truncate wrap={false}>
          {sel.name || store.floorItemTypes[sel.type]?.name || 'Unnamed item'}
        </Text>
        <Caption1 className={styles.muted}>
          Left to right along the item's width. Widths are relative, 1–12: a partition with width 2 is twice
          as wide as one with width 1.
        </Caption1>
        <PartitionList item={sel} />
      </div>
    </div>
  ) : noSelection;

  const itemsTab = (
    <div className={styles.split}>
      <div className={styles.half}>
        <PlanItemList filter={listFilter} onFilterChange={setListFilter} />
      </div>
      <div className={styles.half}>
        <Text className={styles.sectionTitle}>Selected item</Text>
        <div className={styles.details}>{selectedDetails}</div>
      </div>
    </div>
  );

  return (
    <TabbedPanel
      className={styles.root}
      title="Floor Details"
      titleIcon={<TableSimpleRegular />}
      selectedTab={tab}
      onTabSelect={setTab}
      tabs={[
        { id: 'floor', label: 'Floor', icon: <GridRegular />, content: floorTab },
        { id: 'items', label: 'Items', icon: <ShapesRegular />, content: itemsTab },
        { id: 'partitions', label: 'Partitions', icon: <ColumnTripleRegular />, content: partitionsTab },
      ]}
    />
  );
};
const ObservedPropertiesPanel = observer(PropertiesPanel)
export default ObservedPropertiesPanel;
