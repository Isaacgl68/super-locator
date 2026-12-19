import React, { useRef } from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import { GRID_UNIT_SIZE as U } from '../model/constants';

// Largest size of the map in px; the floor's aspect ratio decides the rest.
const MAX_W = 200;
const MAX_H = 140;
const FALLBACK_COLOR = '#9e9e9e';
// Items smaller than this on the map (px) are drawn at this size, around their
// center, so they stay visible on a big floor.
const MIN_ITEM_PX = 4;

const useStyles = makeStyles({
  root: {
    position: 'absolute',
    right: tokens.spacingHorizontalM,
    bottom: tokens.spacingVerticalM,
    zIndex: 1,
    padding: tokens.spacingHorizontalXS,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    lineHeight: 0,
  },
  svg: {
    display: 'block',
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
  const svgRef = useRef(null);
  const floor = store.floorData;
  if (!store.showMiniMap || !floor?.width || !floor?.height || !store.viewSize.width) return null;

  // px per grid unit on the map
  const scale = Math.min(MAX_W / floor.width, MAX_H / floor.height);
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
        aria-label="Floor overview: click to move the view"
      >
        <rect width={floor.width} height={floor.height} fill="#fafafa" stroke="#bdbdbd" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {store.planItems.map(item => {
          const selected = item.id === store.selectedItemId;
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
              stroke={selected ? '#FF9800' : 'none'}
              strokeWidth={selected ? 2 : 0}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        <rect
          x={view.x}
          y={view.y}
          width={view.w}
          height={view.h}
          fill={tokens.colorBrandBackground}
          fillOpacity={0.08}
          stroke={tokens.colorBrandStroke1}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
});

export default MiniMap;
