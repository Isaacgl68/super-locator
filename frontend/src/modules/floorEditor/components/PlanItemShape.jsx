import React from 'react';
import { Group, Line, Rect, Text } from 'react-konva';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import { GRID_UNIT_SIZE as U } from '../model/constants';
import { center, fromCenter, normalizeAngle, partitionSpans, snapCenter } from '../model/geometry';

const FALLBACK_COLOR = '#90A4AE';
const LABEL_SCREEN_PX = 13; // label font size on screen, at any zoom
const FADED_OPACITY = 0.25;
const FOUND_COLOR = '#D50000';
const MIN_LABEL_SCREEN_PX = 8; // below this the box is too small: hide the label

/**
 * One plan item. The Konva Group sits at the item's center (offset = half size),
 * so rotation and Transformer scaling both pivot around the center, and after a
 * drag or transform the group's x/y is the new center.
 */
const PlanItemShape = observer(({ item }) => {
  const store = useFloorEditorStore();
  const type = store.floorItemTypes[item.type];
  const selected = store.selectedItemId === item.id;
  // What the user looks for: the partitions of this item that have it; the rest of the floor is faded.
  const { found } = store;
  const foundPartitions = found?.spots.get(item.id);
  const spans = partitionSpans(item);
  const w = item.width * U;
  const h = item.height * U;
  const c = center(item);

  const select = () => {
    if (!selected && !store.readOnly) store.setSelectedItem(item);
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

  // Hover tooltip (rendered as HTML over the canvas by FloorTooltip).
  const showHover = (e) => {
    if (e.target.getStage()?.isDragging?.() || e.evt?.buttons) return;
    const p = e.target.getStage()?.getPointerPosition();
    if (p) store.setHover({ id: item.id, x: p.x, y: p.y });
  };
  const hideHover = () => store.setHover(null);
  // A touch screen has no hover, so in the end user app a tap (or click) shows it, at once.
  const showOnTap = (e) => {
    if (!store.readOnly) return;
    e.cancelBubble = true; // the stage's tap hides it
    const p = e.target.getStage()?.getPointerPosition();
    if (p) store.setHover({ id: item.id, x: p.x, y: p.y, now: true });
  };

  // Label: one line, "…" when too long, font sized for the screen (not the
  // floor) so it stays readable at any zoom, but never taller than the box.
  const zoom = store.zoomLevel;
  const label = item.name || type?.name || '';
  const fontSize = Math.min(LABEL_SCREEN_PX / zoom, h * 0.6);
  const showLabel = label && fontSize * zoom >= MIN_LABEL_SCREEN_PX && w * zoom >= 24;
  const padding = Math.min(4 / zoom, w * 0.1);
  // Keep text readable: flip it when the item is upside down.
  const flipText = item.rotation > 90 && item.rotation <= 270;

  return (
    <Group
      id={`item-${item.id}`}
      x={c.x * U}
      y={c.y * U}
      offsetX={w / 2}
      offsetY={h / 2}
      rotation={item.rotation}
      opacity={found && !foundPartitions ? FADED_OPACITY : 1}
      draggable={store.editable}
      onMouseDown={select}
      onTap={(e) => { select(); showOnTap(e); }}
      onClick={showOnTap}
      onDragStart={() => { select(); hideHover(); }}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformStart={hideHover}
      onTransformEnd={onTransformEnd}
      onMouseEnter={(e) => { setCursor(e, store.editable ? 'move' : 'default'); showHover(e); }}
      onMouseMove={showHover}
      onMouseLeave={(e) => { setCursor(e, ''); hideHover(); }}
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
      {foundPartitions && spans.filter((s) => !foundPartitions.has(s.partition.id)).map((s) => (
        <Rect key={s.partition.id} x={s.x * U} width={s.width * U} height={h} fill="white" opacity={0.65} listening={false} />
      ))}
      {spans.slice(1).map((s) => (
        <Line
          key={s.partition.id}
          points={[s.x * U, 0, s.x * U, h]}
          stroke="rgba(255,255,255,0.85)"
          strokeWidth={1.5 / zoom}
          dash={[4 / zoom, 3 / zoom]}
          listening={false}
        />
      ))}
      {showLabel && (
        <Text
          text={label}
          x={w / 2}
          y={h / 2}
          offsetX={w / 2}
          offsetY={h / 2}
          rotation={flipText ? 180 : 0}
          width={w}
          height={h}
          padding={padding}
          align="center"
          verticalAlign="middle"
          fontSize={fontSize}
          fontFamily="Segoe UI, system-ui, sans-serif"
          fontStyle="600"
          fill="white"
          shadowColor="black"
          shadowOpacity={0.35}
          shadowBlur={2 / zoom}
          wrap="none"
          ellipsis
          listening={false}
        />
      )}
      {foundPartitions && spans.filter((s) => foundPartitions.has(s.partition.id)).map((s) => (
        <Rect
          key={s.partition.id}
          name="found"
          x={s.x * U}
          width={s.width * U}
          height={h}
          stroke={FOUND_COLOR}
          strokeWidth={3 / zoom}
          cornerRadius={4}
          shadowColor={FOUND_COLOR}
          shadowBlur={12}
          listening={false}
        />
      ))}
    </Group>
  );
});

export default PlanItemShape;
