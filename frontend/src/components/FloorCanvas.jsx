import React, { useEffect, useRef } from 'react';
import { Stage, Layer, Rect, Shape, Transformer } from 'react-konva';
import { observer } from 'mobx-react';
import store from '../model/Store.js';
import { GRID_UNIT_SIZE as U } from '../model/constants';
import PlanItemShape from './PlanItemShape.jsx';

const WHEEL_ZOOM_STEP = 1.1;
const ROTATION_SNAPS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Floor background and grid lines (not interactive except for deselecting). */
const FloorBackground = observer(() => {
  const w = (store.floorData?.width ?? 0) * U;
  const h = (store.floorData?.height ?? 0) * U;
  if (!w || !h) return null;
  return (
    <>
      <Rect name="floor" width={w} height={h} fill="white" shadowColor="black" shadowOpacity={0.15} shadowBlur={12} />
      <Shape
        listening={false}
        stroke="#e3e3e3"
        strokeWidth={1}
        strokeScaleEnabled={false}
        sceneFunc={(ctx, shape) => {
          ctx.beginPath();
          for (let x = 0; x <= w; x += U) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
          for (let y = 0; y <= h; y += U) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
          ctx.strokeShape(shape);
        }}
      />
      <Rect width={w} height={h} stroke="#9e9e9e" strokeWidth={1} strokeScaleEnabled={false} listening={false} />
    </>
  );
});

/** Resize/rotate handles, attached to the selected item's group. */
const SelectionTransformer = observer(() => {
  const trRef = useRef(null);
  const sel = store.selectedItem;

  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = sel ? tr.getStage()?.findOne(`#item-${sel.id}`) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [sel, sel?.x, sel?.y, sel?.width, sel?.height, sel?.rotation]);

  return (
    <Transformer
      ref={trRef}
      keepRatio={false}
      flipEnabled={false}
      ignoreStroke
      rotationSnaps={ROTATION_SNAPS}
      rotationSnapTolerance={6}
      borderStroke="#FF9800"
      anchorStroke="#FF9800"
      anchorSize={9}
      anchorCornerRadius={2}
      boundBoxFunc={(oldBox, newBox) =>
        Math.abs(newBox.width) < 10 || Math.abs(newBox.height) < 10 ? oldBox : newBox}
    />
  );
});

const FloorCanvas = observer(() => {
  const { viewSize, zoomLevel, stagePos } = store;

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

  const onBackgroundDown = (e) => {
    const t = e.target;
    if (t === t.getStage() || t.name() === 'floor') store.setSelectedItem(null);
  };

  if (!viewSize.width || !viewSize.height) return null;

  return (
    <Stage
      width={viewSize.width}
      height={viewSize.height}
      scaleX={zoomLevel}
      scaleY={zoomLevel}
      x={stagePos.x}
      y={stagePos.y}
      draggable
      onWheel={onWheel}
      onDragStart={() => store.setHover(null)}
      onDragEnd={onStageDragEnd}
      onMouseDown={onBackgroundDown}
      onTouchStart={onBackgroundDown}
    >
      <Layer listening>
        <FloorBackground />
      </Layer>
      <Layer>
        {store.planItems.map(item => <PlanItemShape key={item.id} item={item} />)}
        <SelectionTransformer />
      </Layer>
    </Stage>
  );
});

export default FloorCanvas;
