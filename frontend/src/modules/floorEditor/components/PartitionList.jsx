import React, { useRef, useState } from 'react';
import {
  Button, Caption1, Input, Tooltip, makeStyles, mergeClasses, shorthands, tokens,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular, ReOrderDotsVerticalRegular } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import PartitionContents from './PartitionContents.jsx';

// Relative widths: whole numbers 1-12 (same limits as the backend).
const MIN_WIDTH = 1;
const MAX_WIDTH = 12;
const validWidth = (text) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= MIN_WIDTH && n <= MAX_WIDTH;
};
const pct = (n) => `${Math.round(n * 1000) / 10}%`;
// A card: drag handle | fields (# + name + width, the contents below) | delete; the side buttons are centered
// in the card's height. The header lines up with the fields.
const CARD_COLUMNS = '22px 1fr 28px';
const FIELD_COLUMNS = '20px 1fr 52px';
const CARD_GAP = 10; // px between cards; the drop line is drawn in the middle of it

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: `${CARD_GAP}px`,
    // room for the cards' shadows inside the scrolling panel
    paddingInline: '4px',
    paddingBottom: tokens.spacingVerticalS,
  },
  head: {
    display: 'grid',
    gridTemplateColumns: CARD_COLUMNS,
    columnGap: tokens.spacingHorizontalXS,
    // line up with the fields inside a card (its padding + border)
    paddingInline: `calc(${tokens.spacingHorizontalS} + 1px)`,
    marginBottom: `-${CARD_GAP / 2}px`,
    color: tokens.colorNeutralForeground3,
  },
  card: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: CARD_COLUMNS,
    columnGap: tokens.spacingHorizontalXS,
    alignItems: 'center',
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border('1px', 'solid', tokens.colorNeutralStroke2),
    boxShadow: tokens.shadow2,
    transitionProperty: 'box-shadow, border-color, opacity',
    transitionDuration: tokens.durationFaster,
    ':hover': {
      boxShadow: tokens.shadow8,
      ...shorthands.borderColor(tokens.colorNeutralStroke1Hover),
    },
    ':focus-within': {
      ...shorthands.borderColor(tokens.colorBrandStroke2),
    },
  },
  dragging: {
    opacity: 0.5,
    boxShadow: 'none',
    ...shorthands.borderStyle('dashed'),
  },
  // where a dragged card will land: a line in the gap above / below this card
  dropBefore: {
    '::before': {
      content: '""',
      position: 'absolute',
      left: tokens.spacingHorizontalS,
      right: tokens.spacingHorizontalS,
      top: `${-(CARD_GAP / 2) - 2.5}px`,
      height: '3px',
      borderRadius: '2px',
      backgroundColor: tokens.colorBrandBackground,
    },
  },
  dropAfter: {
    '::after': {
      content: '""',
      position: 'absolute',
      left: tokens.spacingHorizontalS,
      right: tokens.spacingHorizontalS,
      bottom: `${-(CARD_GAP / 2) - 2.5}px`,
      height: '3px',
      borderRadius: '2px',
      backgroundColor: tokens.colorBrandBackground,
    },
  },
  fields: {
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXS,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: FIELD_COLUMNS,
    columnGap: tokens.spacingHorizontalXS,
    alignItems: 'center',
  },
  // the contents line up with the name field
  contents: { marginInlineStart: `calc(20px + ${tokens.spacingHorizontalXS})` },
  handle: {
    minWidth: 0,
    cursor: 'grab',
    color: tokens.colorNeutralForeground3,
  },
  headOrder: {
    textAlign: 'center',
  },
  // the partition's position, as a small round badge
  order: {
    justifySelf: 'center',
    width: '20px',
    height: '20px',
    lineHeight: '20px',
    textAlign: 'center',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground2,
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
  },
  input: { minWidth: 0 },
  add: { alignSelf: 'flex-start' },
});

/**
 * The selected plan item's partitions: side by side along its width, in order (1 = left of the unrotated
 * item). Each: name, relative width (share of the item's width = width / sum of widths), the categories and
 * products it holds, delete (not the last one: a plan item always has at least one). Reorder by dragging the handle (or
 * Up/Down on it); add at the end.
 */
const PartitionList = observer(function PartitionList({ item }) {
  const store = useFloorEditorStore();
  const styles = useStyles();
  // Width text being typed, per partition id: only valid widths are committed to the store.
  const [drafts, setDrafts] = useState({});
  // Drag and drop: the card is draggable only while its handle is pressed (so text in inputs stays selectable).
  const [armedId, setArmedId] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dropIndex, setDropIndex] = useState(null); // insert position 0..n in the current list
  const handles = useRef(new Map());

  const parts = item.partitions ?? [];
  const total = parts.reduce((sum, p) => sum + p.width, 0) || 1;
  const disabled = !store.editable;

  const endDrag = () => {
    setArmedId(null);
    setDragId(null);
    setDropIndex(null);
  };
  const drop = () => {
    const from = parts.findIndex((p) => p.id === dragId);
    if (from >= 0 && dropIndex !== null) {
      store.reorderPartition(item.id, dragId, dropIndex > from ? dropIndex - 1 : dropIndex);
    }
    endDrag();
  };
  const moveByKey = (e, p) => {
    const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    store.movePartition(item.id, p.id, delta);
    // the moved card's DOM node may lose focus: give it back
    requestAnimationFrame(() => handles.current.get(p.id)?.focus());
  };

  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <span />
        <div className={styles.row}>
          <Caption1 className={styles.headOrder}>#</Caption1>
          <Caption1>Name</Caption1>
          <Caption1>Width</Caption1>
        </div>
      </div>
      {parts.map((p, i) => {
        const draft = drafts[p.id];
        const invalid = draft !== undefined && !validWidth(draft);
        const label = `Partition ${i + 1}`;
        const dropping = dragId !== null && dragId !== p.id;
        return (
          <div
            key={p.id}
            className={mergeClasses(
              styles.card,
              dragId === p.id && styles.dragging,
              dropping && dropIndex === i && styles.dropBefore,
              dropping && dropIndex === i + 1 && i === parts.length - 1 && styles.dropAfter,
            )}
            draggable={!disabled && armedId === p.id}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', p.id);
              setDragId(p.id);
            }}
            onDragOver={(e) => {
              if (dragId === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              const box = e.currentTarget.getBoundingClientRect();
              setDropIndex(e.clientY < box.top + box.height / 2 ? i : i + 1);
            }}
            onDrop={(e) => {
              e.preventDefault();
              drop();
            }}
            onDragEnd={endDrag}
          >
            <Tooltip relationship="label" content="Drag to reorder (or Up / Down keys)">
              <Button
                size="small"
                appearance="transparent"
                className={styles.handle}
                icon={<ReOrderDotsVerticalRegular />}
                disabled={disabled || parts.length === 1}
                ref={(el) => (el ? handles.current.set(p.id, el) : handles.current.delete(p.id))}
                onPointerDown={() => setArmedId(p.id)}
                onPointerUp={() => setArmedId(null)}
                onKeyDown={(e) => moveByKey(e, p)}
              />
            </Tooltip>
            <div className={styles.fields}>
              <div className={styles.row}>
                <Caption1 className={styles.order}>{p.order ?? i + 1}</Caption1>
                <Input
                  size="small"
                  className={styles.input}
                  aria-label={`${label} name`}
                  disabled={disabled}
                  value={p.name ?? ''}
                  onChange={(e, data) => store.updatePartition(item.id, p.id, { name: data.value })}
                />
                <Tooltip
                  relationship="description"
                  content={invalid ? `A whole number, ${MIN_WIDTH}–${MAX_WIDTH} (not saved)` : `Relative width: ${pct(p.width / total)} of the item`}
                >
                  <Input
                    size="small"
                    className={styles.input}
                    type="number"
                    min={MIN_WIDTH}
                    max={MAX_WIDTH}
                    step={1}
                    aria-label={`${label} relative width`}
                    aria-invalid={invalid}
                    disabled={disabled}
                    value={draft ?? String(p.width)}
                    onChange={(e, data) => {
                      setDrafts((d) => ({ ...d, [p.id]: data.value }));
                      if (validWidth(data.value)) store.updatePartition(item.id, p.id, { width: Number(data.value) });
                    }}
                    onBlur={() => setDrafts((d) => {
                      const { [p.id]: _discard, ...rest } = d;
                      return rest;
                    })}
                  />
                </Tooltip>
              </div>
              <div className={styles.contents}>
                <PartitionContents itemId={item.id} partition={p} label={label} disabled={disabled} />
              </div>
            </div>
            <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${label}`}
              title={parts.length === 1 ? 'An item needs at least one partition' : 'Delete'}
              disabled={disabled || parts.length === 1}
              onClick={() => store.removePartition(item.id, p.id)} />
          </div>
        );
      })}
      <Button size="small" appearance="subtle" className={styles.add} icon={<AddRegular />}
        disabled={disabled} onClick={() => store.addPartition(item.id)}>
        Add partition
      </Button>
    </div>
  );
});

export default PartitionList;
