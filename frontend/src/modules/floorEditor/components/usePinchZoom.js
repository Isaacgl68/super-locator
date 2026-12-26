import { useEffect } from 'react';

const OPTIONS = { capture: true, passive: false };

/** Middle of the first two fingers (px inside `el`) and the distance between them (null with one finger). */
function gestureOf(touches, el) {
  const { left, top } = el.getBoundingClientRect();
  const [a, b = a] = touches;
  return {
    x: (a.clientX + b.clientX) / 2 - left,
    y: (a.clientY + b.clientY) / 2 - top,
    distance: a === b ? null : Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
  };
}

/**
 * Two fingers on the canvas zoom (and pan) the floor. From the second finger until all are lifted Konva doesn't get
 * the touches, so it neither drags nor taps; a finger that is left pans.
 * `stageRef` = the Konva stage; `ready` = it is rendered.
 */
export default function usePinchZoom(stageRef, store, ready) {
  useEffect(() => {
    const el = stageRef.current?.container();
    if (!ready || !el) return undefined;
    let last = null; // the gesture at the previous event; null = not pinching

    const onTouch = (e) => {
      const touches = [...e.touches].filter((t) => el.contains(t.target));
      if (!last && touches.length < 2) return;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      if (!last) {
        const stage = stageRef.current; // read now: StrictMode makes a second stage in the same container
        // The first finger may be dragging the floor (its position goes to the store now) or an item.
        stage.stopDrag();
        stage.find((node) => node.isDragging()).forEach((node) => node.stopDrag());
        store.setHover(null);
      }
      const next = touches.length ? gestureOf(touches, el) : null;
      // When a finger is added or lifted the middle jumps: only start again from there.
      if (e.type === 'touchmove' && last) store.pinch(last, next);
      last = next;
    };

    const types = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
    types.forEach((type) => el.addEventListener(type, onTouch, OPTIONS));
    return () => types.forEach((type) => el.removeEventListener(type, onTouch, OPTIONS));
  }, [stageRef, store, ready]);
}
