import React from 'react';
import { Group, Rect, Text } from 'react-konva';
import { observer } from 'mobx-react';
import store from '../model/Store.js';
import { GRID_UNIT_SIZE as U } from '../model/constants';
import { center, fromCenter, normalizeAngle, snapCenter } from '../model/geometry';

const FALLBACK_COLOR = '#90A4AE';

/**
 * One plan item. The Konva Group sits at the item's center (offset = half size),
 * so rotation and Transformer scaling both pivot around the center, and after a
 * drag or transform the group's x/y is the new center.
 */
const PlanItemShape = observer(({ item }) => {
  const type = store.floorItemTypes[item.type];
  const selected = store.selectedItemId === item.id;
  const w = item.width * U;
  const h = item.height * U;
  const c = center(item);

  const select = () => {
    if (!selected) store.setSelectedItem(item);
  };

  const setCursor = (e, cursor) => {
    const stage = e.target.getStage();
    if (stage) stage.container().style.cursor = cursor;
  };

  // Snap while dragging so the item visibly jumps grid cell to grid cell.
  const onDragMove = (e) => {
    const n = e.target;
    const s = snapCenter(n.x() / U, n.y() / U, item.width, item.height, item.rotation, store.floorData);
    n.position({ x: s.x * U, y: s.y * U });
  };

  const onDragEnd = (e) => {
    const n = e.target;
    store.updatePlanItem(item.id, fromCenter(n.x() / U, n.y() / U, item.width, item.height));
  };

  // The Transformer changes scale/rotation/position of the group; fold the scale
  // back into width/height (whole grid units) and snap the result.
  const onTransformEnd = (e) => {
    const n = e.target;
    const width = Math.max(1, Math.round(item.width * n.scaleX()));
    const height = Math.max(1, Math.round(item.height * n.scaleY()));
    const rotation = normalizeAngle(n.rotation());
    const s = snapCenter(n.x() / U, n.y() / U, width, height, rotation, store.floorData);
    n.scale({ x: 1, y: 1 });
    n.position({ x: s.x * U, y: s.y * U });
    n.rotation(rotation);
    store.updatePlanItem(item.id, { ...fromCenter(s.x, s.y, width, height), rotation });
  };

  const label = item.name || type?.name || '';
  const fontSize = Math.max(8, Math.min(16, Math.min(w, h) * 0.35));

  return (
    <Group
      id={`item-${item.id}`}
      x={c.x * U}
      y={c.y * U}
      offsetX={w / 2}
      offsetY={h / 2}
      rotation={item.rotation}
      draggable
      onMouseDown={select}
      onTap={select}
      onDragStart={select}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      onMouseEnter={(e) => setCursor(e, 'move')}
      onMouseLeave={(e) => setCursor(e, '')}
    >
      <Rect
        width={w}
        height={h}
        fill={type?.color ?? FALLBACK_COLOR}
        opacity={selected ? 1 : 0.85}
        stroke={selected ? '#FF9800' : 'rgba(0,0,0,0.35)'}
        strokeWidth={selected ? 2 : 1}
        cornerRadius={4}
        shadowColor="black"
        shadowOpacity={selected ? 0.3 : 0}
        shadowBlur={8}
      />
      {label && (
        <Text
          text={label}
          width={w}
          height={h}
          padding={4}
          align="center"
          verticalAlign="middle"
          fontSize={fontSize}
          fill="white"
          wrap="word"
          ellipsis
          listening={false}
        />
      )}
    </Group>
  );
});

export default PlanItemShape;
