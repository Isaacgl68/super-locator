import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { makeStyles } from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useRootStore } from '../../state/RootStoreContext.js';
import { FloorTooltip } from '../floorEditor/viewer.js';
import DriveControls from './DriveControls.jsx';
import { buildFurniture } from './furniture';
import CameraRig from './scene/CameraRig.jsx';
import Canvas3D from './scene/Canvas3D.jsx';
import FirstPerson from './scene/FirstPerson.jsx';
import Floor from './scene/Floor.jsx';
import { FoundFrames, Furniture, Names } from './scene/Furniture.jsx';
import Lighting from './scene/Lighting.jsx';
import PartBatch from './scene/partBatch.js';
import Picker from './scene/Picker.jsx';
import Walker from './scene/Walker.jsx';
import { boxAround, foundParts, withPoints } from './scene/highlight.js';
import { FrameWatch, lowerQuality, pickQuality } from './scene/quality.js';
import useBrokenCanvas from './scene/useBrokenCanvas.js';

const BACKGROUND = '#e6ece7';
const NONE = [];
const MAX_REBUILDS = 3; // of a broken canvas, then the 2D map is shown
const REBUILD_MS = 500; // time for the graphics card to recover

const useStyles = makeStyles({
  root: { position: 'relative', flex: '1 1 0', minWidth: 0, height: '100%', overflow: 'hidden', backgroundColor: BACKGROUND },
  canvas: { position: 'absolute', inset: 0, '& canvas': { display: 'block', touchAction: 'none', outlineOffset: '-3px' } },
});

/**
 * The floor in 3D, instead of the 2D canvas: the same plan, finding and tooltip (`rootStore.floorEditor`), its own camera.
 * `onReady(handle)` gives what the buttons call; `onFail` = this device can't show it.
 * `children({ places, quality })` = more to draw in the scene (the mini game's products); places = where the furniture stands (buildFurniture).
 */
const FloorView3D = observer(function FloorView3D({ onReady, onFail, children }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorEditor: store, walk } = useRootStore();
  const { floorData: floor, planItems: items, floorItemTypes: types, found, viewSize } = store;
  const rootRef = useRef(null);
  const [quality, setQuality] = useState(pickQuality);
  const lowest = useRef(false);

  useEffect(() => { if (!quality) onFail(); }, [quality, onFail]);

  // In the store: the tooltip needs it too, and the 2D map starts with it
  useEffect(() => {
    const sizes = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      store.setViewSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    sizes.observe(rootRef.current);
    return () => sizes.disconnect();
  }, [store]);
  const { width, height } = viewSize;
  const size = useMemo(() => ({ width, height }), [width, height]);

  const onSlow = useCallback(() => {
    if (lowest.current) return;
    setQuality((now) => {
      const next = lowerQuality(now);
      lowest.current = !next;
      return next ?? now;
    });
  }, []);
  // A broken canvas is replaced by a new one (another key), when the page is seen
  const [canvasKey, setCanvasKey] = useState(0);
  const rebuild = useRef({ count: 0, timer: null }).current;
  const onBroken = useCallback(() => {
    if (rebuild.timer) return;
    if (rebuild.count++ >= MAX_REBUILDS) {
      onFail();
      return;
    }
    const tryIt = () => {
      if (document.hidden) {
        rebuild.timer = setTimeout(tryIt, REBUILD_MS);
        return;
      }
      rebuild.timer = null;
      setCanvasKey((key) => key + 1);
    };
    rebuild.timer = setTimeout(tryIt, REBUILD_MS);
  }, [rebuild, onFail]);
  useEffect(() => () => {
    clearTimeout(rebuild.timer);
    rebuild.timer = null;
  }, [rebuild]);

  const onHover = useCallback((hover) => { if (hover || store.hover) store.setHover(hover); }, [store]);
  const onMove = useCallback(() => { if (store.hover) store.setHover(null); }, [store]);

  return (
    <div className={styles.root} ref={rootRef}>
      {quality && (
        <div className={styles.canvas} dir="ltr">
          <Canvas3D key={canvasKey} size={size} quality={quality} label={t('floorView.map3d')} onFail={onFail}>
            <Scene floor={floor} items={items} types={types} spots={found?.spots ?? null} walk={walk} trip={walk.trip} drive={walk.drive} quality={quality}
              onReady={onReady} onMove={onMove} onHover={onHover} onSlow={onSlow} onBroken={onBroken} extras={children} />
          </Canvas3D>
        </div>
      )}
      {walk.drive?.isReady && <DriveControls drive={walk.drive} size={size} />}
      <FloorTooltip />
    </div>
  );
});

/** All the furniture of the floor; new when the plan or the level of detail changes. */
function useFurniture(items, floor, types, quality) {
  const built = useMemo(() => {
    const batch = new PartBatch();
    const places = buildFurniture(batch, { items, floor, types, detailed: quality.singleProducts });
    return { batch, places, meshes: batch.build(quality) };
    // A new number of pixels doesn't change the furniture
  }, [items, floor, types, quality.name]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => built.batch.dispose(), [built]);
  return built;
}

function Scene({ floor, items, types, spots, walk, trip, drive, quality, onReady, onMove, onHover, onSlow, onBroken, extras }) {
  const { gl } = useThree();
  const isRide = Boolean(trip ?? drive);
  const { batch, meshes, places } = useFurniture(items, floor, types, quality);
  const parts = useMemo(() => (spots ? foundParts(places, spots) : NONE), [places, spots]);
  // With the way to it as it is now (after a ride: from the figure again): moving the figure later doesn't move the camera
  const foundBox = useMemo(() => (parts.length ? withPoints(boxAround(parts), walk.way ?? NONE) : null), [parts, walk, isRide]); // eslint-disable-line react-hooks/exhaustive-deps
  const watch = useMemo(() => new FrameWatch(), []);
  useFrame(() => { if (!quality.forced && watch.add(performance.now())) onSlow(); });
  useBrokenCanvas(gl, onBroken);
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <Lighting floor={floor} places={places} quality={quality} />
      <Floor floor={floor} places={places} quality={quality} />
      {/* Seen by the walker the store has its colors */}
      <Furniture batch={batch} meshes={meshes} spots={isRide ? null : spots} />
      {parts.length > 0 && <FoundFrames parts={parts} through={!isRide} />}
      <Names places={places} types={types} parts={parts} isDriving={Boolean(drive)} onlyFound={Boolean(trip)} />
      <FirstPerson trip={trip} drive={drive} quality={quality} />
      <CameraRig floor={floor} foundBox={foundBox} taken={isRide} onReady={onReady} onMove={onMove} />
      <Walker walk={walk} onHover={onHover} />
      <Picker places={places} onHover={onHover} />
      {extras?.({ places, quality })}
    </>
  );
}

export default FloorView3D;
