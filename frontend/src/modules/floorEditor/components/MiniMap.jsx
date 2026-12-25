import React, { useRef } from 'react';
import { makeStyles, shorthands, tokens } from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useFloorEditorStore } from '../model';
import { GRID_UNIT_SIZE as U } from '../model/constants';

// Largest size of the map in px; the floor's aspect ratio decides the rest.
const MAX_W = 200;
const MAX_H = 140;
const FALLBACK_COLOR = '#9e9e9e';
// Items smaller than this on the map (px) are drawn at this size, around their
// center, so they stay visible on a big floor.
const MIN_ITEM_PX = 4;
const NARROW_VIEW_PX = 500; // half size below this (a phone), not to cover the plan

const useStyles = makeStyles({
  root: {
    position: 'absolute',
    left: tokens.spacingHorizontalM,
    bottom: tokens.spacingVerticalM,
    zIndex: 1,
    padding: tokens.spacingHorizontalXS,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    // stands out from the floor plan behind it
    ...shorthands.border('2px', 'solid', tokens.colorNeutralStrokeAccessible),
    boxShadow: tokens.shadow16,
    lineHeight: 0,
  },
  svg: {
    display: 'block',
    overflow: 'visible', // the outlines on the floor's edge are drawn at full width
    cursor: 'pointer',
    touchAction: 'none',
    userSelect: 'none',
  },
});

/**
 * Overview of the whole floor in the canvas corner: items in their type colors,
 * the selected one outlined, and a rectangle for the part that is on screen.
 * Click or drag on it to move the view there. Shown only while part of the
 * floor is off screen (and the toolbar toggle is on).
 */
const MiniMap = observer(() => {
  const store = useFloorEditorStore();
  const styles = useStyles();
  const { t } = useTranslation();
  const svgRef = useRef(null);
  const floor = store.floorData;
  if (!store.showMiniMap || !floor?.width || !floor?.height || !store.viewSize.width) return null;

  // px per grid unit on the map
  const size = store.viewSize.width < NARROW_VIEW_PX ? 0.5 : 1;
  const scale = Math.min(MAX_W / floor.width, MAX_H / floor.height) * size;
  const width = floor.width * scale;
  const height = floor.height * scale;

  // Visible part of the floor, in grid units.
  const z = store.zoomLevel * U;
  const view = {
    x: -store.stagePos.x / z,
    y: -store.stagePos.y / z,
    w: store.viewSize.width / z,
    h: store.viewSize.height / z,
  };

  const wholeFloorVisible = view.x <= 0 && view.y <= 0
    && view.x + view.w >= floor.width && view.y + view.h >= floor.height;
  if (wholeFloorVisible) return null;

  // The on-screen part as drawn: cut at the floor's edges, so all four sides of its outline show.
  const left = Math.min(Math.max(view.x, 0), floor.width);
  const top = Math.min(Math.max(view.y, 0), floor.height);
  const right = Math.min(Math.max(view.x + view.w, 0), floor.width);
  const bottom = Math.min(Math.max(view.y + view.h, 0), floor.height);

  const moveView = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    store.centerOn((e.clientX - r.left) / scale, (e.clientY - r.top) / scale);
  };
  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    store.setHover(null);
    moveView(e);
  };
  const onPointerMove = (e) => {
    if (e.buttons & 1) moveView(e);
  };

  return (
    <div className={styles.root}>
      <svg
        ref={svgRef}
        className={styles.svg}
        width={width}
        height={height}
        viewBox={`0 0 ${floor.width} ${floor.height}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        role="img"
        aria-label={t('floorView.miniMap')}
      >
        <rect width={floor.width} height={floor.height} fill="#fafafa" stroke="#616161" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {store.planItems.map(item => {
          const selected = item.id === store.selectedItemId;
          const found = store.found?.spots.has(item.id);
          const minSize = MIN_ITEM_PX / scale;
          const w = Math.max(item.width, minSize);
          const h = Math.max(item.height, minSize);
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          return (
            <rect
              key={item.id}
              x={cx - w / 2}
              y={cy - h / 2}
              width={w}
              height={h}
              transform={item.rotation ? `rotate(${item.rotation} ${cx} ${cy})` : undefined}
              fill={store.floorItemTypes[item.type]?.color ?? FALLBACK_COLOR}
              opacity={store.found && !found ? 0.25 : 1}
              stroke={found ? '#D50000' : selected ? '#FF9800' : 'none'}
              strokeWidth={found || selected ? 2 : 0}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        <rect
          x={left}
          y={top}
          width={right - left}
          height={bottom - top}
          fill={tokens.colorBrandBackground}
          fillOpacity={0.08}
          stroke={tokens.colorBrandStroke1}
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
});

export default MiniMap;
