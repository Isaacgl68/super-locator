import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeStyles, tokens, Caption1, Body1Strong } from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useFloorEditorStore } from '../model';

const SHOW_DELAY_MS = 500; // hover this long on an item before the tooltip appears
const GAP = 12; // px between the cursor and the tooltip
const EDGE = 8; // px kept free at the canvas edges

const useStyles = makeStyles({
  root: {
    position: 'absolute',
    left: '0 /* @noflip */', // placed with a transform from the left edge, also right to left
    top: 0,
    zIndex: 1,
    pointerEvents: 'none',
    maxWidth: '260px',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
    display: 'flex',
    flexDirection: 'column',
    overflowWrap: 'anywhere',
  },
  sub: {
    color: tokens.colorNeutralForeground3,
  },
});

const fmt = (n) => Math.round(n * 100) / 100;
const clamp = (v, min, max) => (max < min ? min : Math.min(max, Math.max(min, v)));

/**
 * HTML tooltip over the floor canvas for the plan item under the mouse, or the tapped one.
 * Appears after SHOW_DELAY_MS (a tapped one at once), centered above the cursor (below it when there
 * is no room above), and kept inside the canvas.
 */
const FloorTooltip = observer(() => {
  const store = useFloorEditorStore();
  const styles = useStyles();
  const { t } = useTranslation();
  const ref = useRef(null);
  const { hover, viewSize } = store;
  const hoverId = hover?.id ?? null;
  const now = Boolean(hover?.now);

  // Restart the delay whenever the hovered item changes.
  const [shownId, setShownId] = useState(null);
  useEffect(() => {
    setShownId(null);
    if (hoverId == null) return undefined;
    const t = setTimeout(() => setShownId(hoverId), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [hoverId]);

  // Clicked while the delay runs: stays shown when the mouse then moves on the item.
  useEffect(() => { if (now) setShownId(hoverId); }, [now, hoverId]);

  const item = shownId != null && shownId === hoverId
    ? store.planItems.find(i => i.id === hoverId)
    : null;

  // Position after render, when the tooltip's size is known.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !hover) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const left = clamp(hover.x - w / 2, EDGE, viewSize.width - w - EDGE);
    const above = hover.y - GAP - h;
    const top = above >= EDGE ? above : Math.min(hover.y + GAP * 1.5, viewSize.height - h - EDGE);
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  });

  if (!item) return null;

  const type = store.floorItemTypes[item.type];
  const title = item.name || type?.name || t('floorView.item', { id: item.id });

  return (
    <div ref={ref} className={styles.root} role="tooltip">
      <Body1Strong>{title}</Body1Strong>
      {item.name && type?.name && <Caption1 className={styles.sub}>{type.name}</Caption1>}
      {!store.readOnly && (
        <Caption1 className={styles.sub}>
          {fmt(item.width)} × {fmt(item.height)}
          {item.rotation ? ` · ${fmt(item.rotation)}°` : ''}
        </Caption1>
      )}
      {item.partitions?.length > 1 && (
        <Caption1 className={styles.sub}>
          {t('floorView.partitions', { count: item.partitions.length, names: item.partitions.map((p) => p.name || '—').join(' · ') })}
        </Caption1>
      )}
    </div>
  );
});

export default FloorTooltip;
