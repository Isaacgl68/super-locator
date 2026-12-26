import React, { useEffect, useRef } from 'react';
import { Stage, Layer, Rect, Shape, Transformer } from 'react-konva';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import { GRID_UNIT_SIZE as U } from '../model/constants';
import PlanItemShape from './PlanItemShape.jsx';
import usePinchZoom from './usePinchZoom.js';

const WHEEL_ZOOM_STEP = 1.1;
const ROTATION_SNAPS = [0, 45, 90, 135, 180, 225, 270, 315];
// Darker grid lines every MAJOR_GRID units (on top of the 1-unit grid).
const MAJOR_GRID = 10;

// Floor "shadow": a plain offset rect, SHADOW_PX on screen. A blurred Konva
// shadow is recomputed on every pan/zoom frame, which is costly on big floors.
const SHADOW_PX = 4;

/** Floor background and grid lines (not interactive); the 1-unit grid is for editing only. */
const FloorBackground = observer(() => {
  const store = useFloorEditorStore();
  const w = (store.floorData?.width ?? 0) * U;
  const h = (store.floorData?.height ?? 0) * U;
  const zoom = store.zoomLevel;
  if (!w || !h) return null;
  const shadow = SHADOW_PX / zoom;
  return (
    <>
      <Rect x={shadow} y={shadow} width={w} height={h} fill="rgba(0,0,0,0.12)" listening={false} perfectDrawEnabled={false} />
      <Rect name="floor" width={w} height={h} fill="white" perfectDrawEnabled={false} />
      {!store.readOnly && <GridLines w={w} h={h} step={U} skip={MAJOR_GRID * U} stroke="#e3e3e3" />}
      <GridLines w={w} h={h} step={MAJOR_GRID * U} stroke="#c8c8c8" />
      <Rect width={w} height={h} stroke="#9e9e9e" strokeWidth={1} strokeScaleEnabled={false} listening={false} />
    </>
  );
});

/**
 * One path of grid lines every `step` px (stage units) inside a w x h floor,
 * leaving out lines on multiples of `skip` (drawn by the major grid).
 */
const GridLines = ({ w, h, step, skip, stroke }) => (
  <Shape
    listening={false}
    stroke={stroke}
    strokeWidth={1}
    strokeScaleEnabled={false}
    perfectDrawEnabled={false}
    sceneFunc={(ctx, shape) => {
      const keep = (v) => !skip || Math.round(v) % skip !== 0;
      ctx.beginPath();
      for (let x = step; x < w; x += step) if (keep(x)) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = step; y < h; y += step) if (keep(y)) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.strokeShape(shape);
    }}
  />
);

/** Resize/rotate handles, attached to the selected item's group. */
const SelectionTransformer = observer(() => {
  const store = useFloorEditorStore();
  const trRef = useRef(null);
  const sel = store.selectedItem;

  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return undefined;
    const attach = () => {
      const node = sel ? tr.getStage()?.findOne(`#item-${sel.id}`) : null;
      tr.nodes(node ? [node] : []);
      tr.getLayer()?.batchDraw();
      return node || !sel;
    };
    // A just-added item's group can be committed to the stage after this
    // effect runs (separate observer render): try again on the next frame.
    if (attach()) return undefined;
    const frame = requestAnimationFrame(attach);
    return () => cancelAnimationFrame(frame);
  }, [sel, sel?.x, sel?.y, sel?.width, sel?.height, sel?.rotation]);

  return (
    <Transformer
      ref={trRef}
      resizeEnabled={store.editable}
      rotateEnabled={store.editable}
      keepRatio={false}
      flipEnabled={false}
      ignoreStroke
      rotationSnaps={ROTATION_SNAPS}
      rotationSnapTolerance={6}
      borderStroke="#FF9800"
      anchorStroke="#FF9800"
      anchorSize={9}
      // Keep the handles just outside the item so small items stay draggable.
      padding={6}
      anchorCornerRadius={2}
      boundBoxFunc={(oldBox, newBox) =>
        Math.abs(newBox.width) < 10 || Math.abs(newBox.height) < 10 ? oldBox : newBox}
    />
  );
});

const FloorCanvas = observer(({ children }) => {
  const store = useFloorEditorStore();
  const { viewSize, zoomLevel, stagePos, found } = store;
  const stageRef = useRef(null);
  const ready = Boolean(viewSize.width && viewSize.height);
  usePinchZoom(stageRef, store, ready);
  // The found items last, so their outlines are on top.
  const planItems = found
    ? [...store.planItems].sort((a, b) => found.spots.has(a.id) - found.spots.has(b.id))
    : store.planItems;

  const onWheel = (e) => {
    e.evt.preventDefault();
    store.setHover(null);
    const stage = e.target.getStage();
    const factor = e.evt.deltaY > 0 ? 1 / WHEEL_ZOOM_STEP : WHEEL_ZOOM_STEP;
    store.zoomTo(store.zoomLevel * factor, stage.getPointerPosition());
  };

  // Item drag events bubble up to the stage: only react to the stage's own pan.
  const onStageDragEnd = (e) => {
    if (e.target === e.target.getStage()) store.setStagePos(e.target.position());
  };

  if (!ready) return null;

  return (
    <Stage
      ref={stageRef}
      width={viewSize.width}
      height={viewSize.height}
      scaleX={zoomLevel}
      scaleY={zoomLevel}
      x={stagePos.x}
      y={stagePos.y}
      draggable
      onWheel={onWheel}
      // A tap that no item took (see PlanItemShape): beside the items.
      onTap={() => store.setHover(null)}
      onDragStart={() => store.setHover(null)}
      onDragEnd={onStageDragEnd}
    >
      <Layer listening>
        <FloorBackground />
      </Layer>
      <Layer>
        {planItems.map(item => <PlanItemShape key={item.id} item={item} />)}
        <SelectionTransformer />
      </Layer>
      {children}
    </Stage>
  );
});

export default FloorCanvas;
