import React, { useEffect, useRef } from 'react';
import './MainPanel.scss';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import FloorCanvas from '../components/FloorCanvas';
import FloorTooltip from '../components/FloorTooltip';
import MiniMap from '../components/MiniMap';

/** `children` = more layers over the canvas (end user app: the user's figure and the way). */
const MainPanel = ({ children }) => {
  const store = useFloorEditorStore();
  const containerRef = useRef(null);
  const fittedFloorId = useRef(null);

  // Keep the canvas the size of the panel.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      store.setViewSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [store]);

  // Fit the whole floor (or what was found on it) when a floor is loaded, and again whenever the panel or
  // floor size changes, until the user zooms or pans (store.autoFit).
  const floorId = store.floorData?.id;
  const { width: floorW, height: floorH } = store.floorData ?? {};
  const { width: viewW, height: viewH } = store.viewSize;
  const { autoFit } = store;
  useEffect(() => {
    if (!floorW || !viewW) return;
    const isNew = fittedFloorId.current !== floorId && !store.keepsView;
    fittedFloorId.current = floorId;
    store.keepsView = false;
    if (autoFit || isNew) store.fitView();
  }, [store, floorId, floorW, floorH, viewW, viewH, autoFit]);

  return (
    <div className="main-panel" ref={containerRef}>
      {/* ltr: the plan and its names are drawn the same in every language */}
      <div className="floor-canvas" dir="ltr"><FloorCanvas>{children}</FloorCanvas></div>
      <FloorTooltip />
      <MiniMap />
    </div>
  );
};

const ObservedMainPanel = observer(MainPanel);
export default ObservedMainPanel;
