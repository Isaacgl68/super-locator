import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { observer } from 'mobx-react';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import FigureMoves from './figureMoves.js';
import { FIGURE_HEIGHT, HELD_PX, SMALLEST_PX } from '../../walk/look.js';
import { calm, figureScale, isInHead, pxPerUnit } from './view.js';
import { makeFigure, makeWay } from './walkShapes.js';

const MIN_DOT_PX = 9; // from dot to dot
const GUIDE_DOT = 1.5; // times as large: the mini game's hint is seen only for a while
const LIFT = 0.35; // of its height, while it is held
const WAVE_AGAIN_MS = 9000; // until the user has moved it once
const GRAB_PX = { mouse: 14, touch: 24 }; // around its middle line

const ground = new Plane(new Vector3(0, 1, 0), 0);
const v = new Vector3();
const point = new Vector2();
const raycaster = new Raycaster();

/**
 * Drags the figure over the floor. Listens on the canvas's parent, to get a press on the figure before the map controls and
 * the picker, which then don't see it.
 * @param {() => number} heightOf the height the figure is drawn at
 * @param {() => void} onPoint the mouse has come to it
 */
function useDrag(walk, heightOf, onHover, onPoint) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const host = el.parentElement;
    let pointed = false;
    let held = null; // { id: pointer, dx, dy: px from it to the figure's feet }

    const toScreen = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight };
    };
    const pointerAt = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const feet = () => toScreen(walk.position.x, 0, walk.position.y);
    const isOn = (e) => {
      if (!walk.position || walk.ride || walk.fixed || e.target !== el) return false;
      const p = pointerAt(e);
      const a = feet();
      const b = toScreen(walk.position.x, heightOf(), walk.position.y);
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const k = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const reach = Math.max(GRAB_PX[e.pointerType] ?? GRAB_PX.touch, Math.hypot(dx, dy) * 0.22);
      return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k) < reach;
    };

    const onDown = (e) => {
      if (held) {
        e.stopPropagation(); // a second finger
        return;
      }
      if (!e.isPrimary || e.button !== 0 || !isOn(e)) return;
      e.stopPropagation();
      const [p, f] = [pointerAt(e), feet()];
      held = { id: e.pointerId, dx: f.x - p.x, dy: f.y - p.y };
      el.setPointerCapture(e.pointerId);
      el.style.cursor = 'grabbing';
      walk.lift();
    };
    const onMove = (e) => {
      if (!held) {
        const was = pointed;
        pointed = e.pointerType === 'mouse' && !e.buttons && isOn(e);
        if (!pointed) return;
        if (!was) onPoint();
        e.stopPropagation();
        el.style.cursor = 'grab';
        onHover(null);
        return;
      }
      e.stopPropagation();
      if (e.pointerId !== held.id) return;
      const p = pointerAt(e);
      point.set(((p.x + held.dx) / el.clientWidth) * 2 - 1, 1 - ((p.y + held.dy) / el.clientHeight) * 2);
      raycaster.setFromCamera(point, camera);
      if (raycaster.ray.intersectPlane(ground, v)) walk.moveTo(v.x, v.z);
    };
    const onUp = (e) => {
      if (!held) return;
      e.stopPropagation();
      if (e.pointerId !== held.id) return;
      held = null;
      el.style.cursor = 'grab';
      walk.drop();
    };
    const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp };
    Object.entries(listeners).forEach(([type, fn]) => host.addEventListener(type, fn, { capture: true }));
    return () => {
      Object.entries(listeners).forEach(([type, fn]) => host.removeEventListener(type, fn, { capture: true }));
      if (held) walk.drop();
    };
  }, [camera, gl, walk, heightOf, onHover, onPoint]);
}

/** The dots of the way; larger and farther apart when seen from far. `isRide` = seen by the walker, who may be on the move: not also through the furniture, but for a hint (`isGuide`). */
function Way({ points, isRide, isGuide }) {
  const { camera, size, invalidate } = useThree();
  const way = useMemo(() => makeWay(), []);
  const filled = useRef({}).current;
  useEffect(() => () => way.dispose(), [way]);
  useEffect(() => invalidate(), [points, isRide, invalidate]);
  useFrame(() => {
    const middle = points[points.length >> 1];
    const wanted = MIN_DOT_PX / pxPerUnit(camera, size, middle.x, middle.y);
    let k = Math.max(1, Math.ceil(wanted * 2) / 2); // in steps, so the dots stay in place while the map moves
    if (isRide && filled.k) k = Math.min(k, filled.k); // nor do they grow again when another way is longer
    if (isGuide) k = GUIDE_DOT;
    if (filled.points === points && filled.k === k) return;
    Object.assign(filled, { points, k });
    way.fill(points, k);
  }, -1);
  return way.meshes.slice(0, isRide && !isGuide ? 1 : 2).map((mesh, i) => <primitive key={i} object={mesh} />);
}

/** The user's yellow figure, to drag to where they are, and the dotted way to what was found. `walk` = rootStore.walk. */
const Walker = observer(function Walker({ walk, onHover }) {
  const { camera, size, invalidate } = useThree();
  const { position, way, guide, distances, lifted, moved, ride } = walk;
  const figure = useMemo(() => makeFigure(), []);
  useEffect(() => () => figure.dispose(), [figure]);
  const heightOf = useMemo(() => () => FIGURE_HEIGHT * figure.root.scale.y, [figure]);
  const moves = useMemo(() => new FigureMoves(figure), [figure]);
  const last = useRef({ x: 0, z: 0, px: 0 }).current; // where it was at the last frame, and its smallest height
  const start = useCallback((move) => {
    if (calm()) return;
    moves.start(move);
    invalidate();
  }, [moves, invalidate]);
  const onPoint = useCallback(() => { if (!moves.move) start('wave'); }, [moves, start]);
  useDrag(walk, heightOf, onHover, onPoint);

  // Waves at first and now and then, to be noticed; not all the time: the map is drawn only while something moves
  const isShown = Boolean(position);
  useEffect(() => {
    if (!isShown || moved) return undefined;
    start('wave');
    const timer = setInterval(onPoint, WAVE_AGAIN_MS);
    return () => clearInterval(timer);
  }, [isShown, moved, start, onPoint]);
  // Off it goes: there is a (new) way
  useEffect(() => { if (distances && !walk.lifted) start('steps'); }, [distances, walk, start]);
  useEffect(() => {
    if (!lifted) return undefined;
    start('hang');
    return () => start('wave'); // put down
  }, [lifted, start]);
  // Hands to the cart
  useEffect(() => {
    if (!ride) return undefined;
    moves.start('push');
    return () => {
      moves.stop('push');
      invalidate();
    };
  }, [ride, moves, invalidate]);

  useLayoutEffect(() => {
    if (position) figure.root.position.set(position.x, 0, position.y);
    invalidate();
  }, [figure, position, lifted, invalidate]);

  useFrame((_, seconds) => {
    if (!position) return;
    const { root, body } = figure;
    // Larger while it is held, not to be hidden under a finger
    const px = lifted ? HELD_PX : SMALLEST_PX;
    last.px = !last.px || Math.abs(px - last.px) < 0.5 ? px : last.px + (px - last.px) * 0.3;
    if (last.px !== px) invalidate();
    root.scale.setScalar(figureScale(camera, size, position.x, position.y, last.px));
    root.visible = !isInHead(camera, ride?.here ?? position);
    if (ride) root.rotation.y = ride.startHeading;
    else root.rotation.y = Math.atan2(camera.position.x - position.x, camera.position.z - position.y); // looks at the user
    const goal = lifted ? LIFT * FIGURE_HEIGHT : 0;
    const left = goal - body.position.y;
    body.position.y = Math.abs(left) < 0.02 ? goal : body.position.y + left * 0.3;
    // How fast it is pulled to the right, as seen by the user
    const side = (position.x - last.x) * Math.cos(root.rotation.y) - (position.y - last.z) * Math.sin(root.rotation.y);
    Object.assign(last, { x: position.x, z: position.y });
    const isMoving = moves.update(seconds, lifted && !calm() ? side / Math.max(seconds, 0.008) : 0);
    if ((isMoving && !ride) || body.position.y !== goal) invalidate();
  }, -1); // after the camera has moved

  if (!position) return null;
  return (
    <>
      <primitive object={figure.root} />
      {way && <Way points={way} isRide={Boolean(ride)} isGuide={Boolean(guide)} />}
    </>
  );
});

export default Walker;
