import React from 'react';
import { Circle, Ellipse, Group, Layer, Line, Path, Rect } from 'react-konva';
import { observer } from 'mobx-react';
import { useRootStore } from '../../state/RootStoreContext.js';
import { C } from '../../shared/characters/palette.js';
import { GRID_UNIT_SIZE as U } from '../floorEditor/viewer.js';
import { FIGURE_HEIGHT, HELD_PX, SMALLEST_PX, WAY_COLOR } from './look.js';

const LIFT = 10; // px
const DRAWN = 49; // px, the height of the drawing below; the feet are at 0, 0
const BODY = 'M-7 -34 H7 Q11 -34 11 -30 L9.5 -18 H7 L5.5 0 H1.5 L0 -13 L-1.5 0 H-5.5 L-7 -18 H-9.5 L-11 -30 Q-11 -34 -7 -34 Z';

/** The user's yellow figure, to drag to where they are, and the dotted way to what was found: a layer of the 2D canvas. */
const Walk2D = observer(function Walk2D() {
  const { walk, floorEditor: { zoomLevel: zoom } } = useRootStore();
  const { position, way, lifted } = walk;
  if (!position) return null;
  // Its size on the floor, but not too small to be seen; larger while it is held, not to be hidden under a finger
  const px = lifted ? HELD_PX : Math.min(HELD_PX, Math.max(SMALLEST_PX, FIGURE_HEIGHT * U * zoom));
  const size = px / DRAWN;
  const dot = Math.max(0.6, Math.min(1, px / HELD_PX));

  const setCursor = (e, cursor) => { e.target.getStage().container().style.cursor = cursor; };
  const onDragMove = (e) => {
    const at = walk.moveTo(e.target.x() / U, e.target.y() / U);
    e.target.position({ x: at.x * U, y: at.y * U });
  };

  return (
    <Layer>
      {way && (
        <Line
          name="way"
          points={way.flatMap((p) => [p.x * U, p.y * U])}
          stroke={WAY_COLOR}
          strokeWidth={(7 * dot) / zoom}
          dash={[0.01 / zoom, (13 * dot) / zoom]} // with round ends: dots
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      )}
      <Group
        name="walker"
        x={position.x * U}
        y={position.y * U}
        scaleX={1 / zoom}
        scaleY={1 / zoom}
        draggable
        onDragStart={(e) => { walk.lift(); setCursor(e, 'grabbing'); }}
        onDragMove={onDragMove}
        onDragEnd={(e) => { walk.drop(); setCursor(e, 'grab'); }}
        onMouseEnter={(e) => setCursor(e, 'grab')}
        onMouseLeave={(e) => { if (!walk.lifted) setCursor(e, ''); }}
      >
        {/* What can be grabbed: as large on every screen */}
        <Rect x={-22} y={-48} width={44} height={62} />
        <Ellipse radiusX={(lifted ? 7 : 11) * size} radiusY={(lifted ? 3 : 4.5) * size} fill={C.ink} opacity={0.35} listening={false} />
        <Group y={lifted ? -LIFT : 0} scaleX={size} scaleY={size} listening={false}>
          <Path data={BODY} fill={C.yellow} stroke={C.ink} strokeWidth={2} lineJoin="round" />
          <Circle y={-41} radius={7.5} fill={C.yellow} stroke={C.ink} strokeWidth={2} />
        </Group>
      </Group>
    </Layer>
  );
});

export default Walk2D;
