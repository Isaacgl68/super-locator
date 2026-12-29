import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { observer } from 'mobx-react';
import { MathUtils, Raycaster, Vector2, Vector3 } from 'three';
import { HANDLE, HAND_X, makeGrabbingHand } from '../../floorPlan3d/scene/cartShapes.js';
import { calm } from '../../floorPlan3d/scene/view.js';
import { GRAB_S } from '../shopping.js';
import { makeArrow, makeProduct, makeStar } from './goodsShapes.js';

const LOW = 2.6; // furniture lower than this has the product on top of it, else it is before a shelf
const SHELF_Y = 1.75;
const OUT = 0.45; // before the shelf's front
const IN = 0.5; // on low furniture: from its front
const TURN = 1.3; // per second
// The hand, in parts of GRAB_S: at the product, closed around it, over the cart, let go; then back to the handle
const REACH = 0.3;
const CLOSED = 0.4;
const OVER_CART = 0.74;
const FALLEN = 0.88;
const DROP = 0.75; // from so high above its place in the cart
const LIFT = 0.35;
const TO_PALM = 0.36; // from a product's middle to the palm
const SHOULDER = { x: 0.8, y: 1.75, z: -0.25 }; // of the walker
const IN_CART = 0.72; // its size there
const NEAREST = 1.2; // larger when it can be grabbed
const TAP = 0.8; // around its middle
const MIDDLE = 0.45;
const BEHIND = 0.36; // the glow, as seen from the camera: not over the package
const STAR_Y = 2; // a star's middle
const STAR_SWING = 0.6; // to each side; a full turn would show it from its edge
const STAR_TAKEN_S = 0.5; // it gets small and falls into the cart
const IN_BASKET = { x: 0, y: 1.2, z: 2 }; // seen from the walker

const raycaster = new Raycaster();
const point = new Vector2();
const middle = new Vector3();
const target = new Vector3();
const held = new Vector3();
const palm = new Vector3();
const rest = new Vector3();
const shoulder = new Vector3();

/** A point of the cart, or of the walker behind it, in the store. */
const inStore = (out, { x, y, heading }, at) => out.set(
  x + Math.cos(heading) * at.x + Math.sin(heading) * at.z, at.y, y - Math.sin(heading) * at.x + Math.cos(heading) * at.z,
);
const part = (value, from, to) => MathUtils.smoothstep(value, from, to);
const turnBetween = (a, b, k) => a + (MathUtils.euclideanModulo(b - a + Math.PI, 2 * Math.PI) - Math.PI) * k;

/** Where in the cart, seen from the walker (as cartShapes.js): two side by side, two behind each other, then a layer on top. */
const slotAt = (i) => ({ x: i % 2 ? 0.2 : -0.2, y: 1.34 + Math.floor(i / 4) * 0.5, z: 1.8 + (Math.floor(i / 2) % 2) * 0.42 });

function standAt({ x, y, facing, itemId }, heights) {
  const height = heights.get(itemId);
  const out = height < LOW ? -IN : OUT;
  return new Vector3(x + Math.sin(facing) * out, height < LOW ? height + 0.12 : SHELF_Y, y + Math.cos(facing) * out);
}

/** One product of the list: turns on its shelf in a glow, then the hand puts it in the cart and it goes with it. */
function Product({ good, stands, drive, hand, isNearest }) {
  const { camera, invalidate } = useThree();
  const { id, name, slot, from, places } = good;
  const product = useMemo(() => makeProduct({ id, name }, places.length), [id, name, places.length]);
  useEffect(() => () => product.dispose(), [product]);
  const state = useRef({ time: 0, taken: 0, size: 1, turn: 0, side: 0 }).current;
  useEffect(() => invalidate(), [good, isNearest, invalidate]);

  useFrame((_, seconds) => {
    const dt = Math.min(seconds, 0.1);
    const still = calm();
    if (!still) state.time += dt;
    const isTaken = slot !== null;
    const takenFrom = isTaken ? places.findIndex((p) => p.x === from.x && p.y === from.y) : -1;
    if (isTaken && !state.side) { // the hand on the product's side
      const { x, y, heading } = drive.here;
      state.side = (from.x - x) * Math.cos(heading) - (from.y - y) * Math.sin(heading) >= 0 ? 1 : -1;
    }
    const before = state.taken;
    if (isTaken) state.taken = still ? 1 : Math.min(1, before + dt / GRAB_S);
    const { taken } = state;
    const size = isNearest ? NEAREST : 1;
    state.size = still ? size : MathUtils.damp(state.size, size, 10, dt);

    product.copies.forEach(({ root, pack, glow }, i) => {
      root.visible = !isTaken || i === takenFrom;
      if (!root.visible) return;
      root.position.copy(stands[i]);
      glow.visible = !isTaken;
      if (!isTaken) {
        root.position.y += Math.sin(state.time * 2.4 + i) * 0.06;
        root.scale.setScalar(state.size);
        glow.position.subVectors(root.position, camera.position).setLength(BEHIND).y += MIDDLE;
        state.turn = pack.rotation.y = places[i].facing + state.time * TURN;
        return;
      }
      const { here } = drive;
      const { side } = state;
      const at = slotAt(slot);
      const carried = part(taken, CLOSED, OVER_CART);
      inStore(target, here, at);
      target.y += DROP;
      root.position.lerp(target, carried);
      root.position.y += Math.sin(Math.PI * carried) * LIFT;
      const size = MathUtils.lerp(NEAREST, IN_CART, carried);
      // Where the hand holds it; it stays there a moment when the product falls
      inStore(shoulder, here, { ...SHOULDER, x: side * SHOULDER.x });
      held.copy(root.position).y += MIDDLE * size;
      const yaw = Math.atan2(held.x - shoulder.x, held.z - shoulder.z);
      palm.copy(held);
      palm.x -= Math.sin(yaw) * TO_PALM * size;
      palm.z -= Math.cos(yaw) * TO_PALM * size;
      root.position.y -= DROP * part(taken, OVER_CART, FALLEN) ** 2;
      root.scale.setScalar(size);
      // Its name to the walker
      const toWalker = turnBetween(yaw, here.heading, carried) + Math.PI;
      pack.rotation.y = turnBetween(state.turn, toWalker + (at.x > 0 ? 0.15 : -0.15) * carried, part(taken, 0, REACH));

      if (taken < 1) {
        const away = part(taken, 0, REACH) * (1 - part(taken, FALLEN, 1)); // from the handle
        inStore(rest, here, { x: side * HAND_X, y: HANDLE.y + 0.1, z: HANDLE.z - 0.15 });
        palm.lerpVectors(rest, palm, away);
        const open = part(taken, 0, REACH * 0.7) * (1 - part(taken, REACH, CLOSED)) + part(taken, OVER_CART, OVER_CART + 0.05) * (1 - part(taken, FALLEN, 1));
        hand.place(palm, shoulder, { side, yaw: turnBetween(here.heading, yaw, away), open, size: MathUtils.lerp(0.75, size, away) });
        hand.root.visible = true;
        drive.busyHand = side;
      } else if (before < 1) drive.busyHand = 0; // FirstPerson shows the cart's own hand from the next frame on
    });
    if (!still && (!isTaken || before < 1)) invalidate();
  }, -1); // after the cart has moved
  return product.copies.map(({ root }, i) => <primitive key={i} object={root} />);
}

/** A bonus star: swings over the floor, its front to the user, until the cart comes to it. */
function Star({ star: { x, y, isTaken }, drive }) {
  const { camera, invalidate } = useThree();
  const star = useMemo(() => makeStar(), []);
  useEffect(() => () => star.dispose(), [star]);
  const state = useRef({ time: 0, taken: 0 }).current;
  useEffect(() => invalidate(), [isTaken, invalidate]);
  useFrame((_, seconds) => {
    const dt = Math.min(seconds, 0.1);
    const still = calm();
    if (!still) state.time += dt;
    if (isTaken) state.taken = still ? 1 : Math.min(1, state.taken + dt / STAR_TAKEN_S);
    const { root, pack, glow } = star;
    const { time, taken } = state;
    root.visible = taken < 1;
    if (!root.visible) return;
    root.position.set(x, STAR_Y + Math.sin(time * 2.4 + x) * 0.1, y);
    if (taken) root.position.lerp(inStore(target, drive.here, IN_BASKET), taken);
    root.scale.setScalar(1 - 0.8 * taken);
    pack.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - y) + Math.sin(time * 2) * STAR_SWING;
    glow.position.subVectors(root.position, camera.position).setLength(BEHIND);
    if (!still) invalidate();
  }, -1);
  return <primitive object={star.root} />;
}

/** Arrows over the checkouts, when there is nothing left to find. */
function Arrows({ checkouts, heights }) {
  const { invalidate } = useThree();
  const arrows = useMemo(() => checkouts.map(() => makeArrow()), [checkouts]);
  useEffect(() => () => arrows.forEach((a) => a.dispose()), [arrows]);
  const time = useRef(0);
  useEffect(() => invalidate(), [arrows, invalidate]);
  useFrame((_, seconds) => {
    if (!calm()) {
      time.current += Math.min(seconds, 0.1);
      invalidate();
    }
    const up = Math.abs(Math.sin(time.current * 3)) * 0.7;
    checkouts.forEach((item, i) => arrows[i].root.position.set(item.x + item.width / 2, heights.get(item.id) + 0.8 + up, item.y + item.height / 2));
  }, -1);
  return arrows.map(({ root }, i) => <primitive key={i} object={root} />);
}

/** A tap on a product. Listens on the canvas's parent, as the figure does (Walker.jsx): the picker then doesn't see it. */
function useTaps(targets, onTap) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const host = el.parentElement;
    const productAt = (e) => {
      const r = el.getBoundingClientRect();
      point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      raycaster.setFromCamera(point, camera);
      const { ray } = raycaster;
      let nearest = null;
      for (const { id, stand } of targets) {
        middle.copy(stand).y += MIDDLE;
        const distance = middle.distanceTo(ray.origin);
        if (ray.distanceToPoint(middle) < TAP && (!nearest || distance < nearest.distance)) nearest = { id, distance };
      }
      return nearest?.id;
    };
    const onDown = (e) => {
      if (e.target !== el || e.button !== 0) return;
      const id = productAt(e);
      if (id === undefined) return;
      e.stopPropagation();
      onTap(id);
    };
    const onMove = (e) => { if (e.pointerType === 'mouse') el.style.cursor = productAt(e) === undefined ? '' : 'pointer'; };
    host.addEventListener('pointerdown', onDown, { capture: true });
    host.addEventListener('pointermove', onMove);
    return () => {
      host.removeEventListener('pointerdown', onDown, { capture: true });
      host.removeEventListener('pointermove', onMove);
      el.style.cursor = '';
    };
  }, [camera, gl, targets, onTap]);
}

const Goods = observer(function Goods({ game, drive, places }) {
  const { goods, inReach, hasAll, checkouts, stars } = game;
  const heights = useMemo(() => new Map(places.map(({ item, height }) => [item.id, height])), [places]);
  const stands = useMemo(() => goods.map((good) => good.places.map((place) => standAt(place, heights))), [goods, heights]);
  const targets = useMemo(() => goods.flatMap((good, i) => (good.slot === null ? stands[i].map((stand) => ({ id: good.id, stand })) : [])), [goods, stands]);
  useTaps(targets, game.grab);
  const hand = useMemo(() => makeGrabbingHand(), []);
  useEffect(() => () => {
    hand.dispose();
    drive.busyHand = 0;
  }, [hand, drive]);
  useFrame(() => { if (!drive.busyHand) hand.root.visible = false; }, -2); // after the cart, before the products
  return (
    <>
      {goods.map((good, i) => <Product key={good.id} good={good} stands={stands[i]} drive={drive} hand={hand} isNearest={inReach[0]?.good.id === good.id} />)}
      <primitive object={hand.root} />
      {stars.map((star) => <Star key={star.id} star={star} drive={drive} />)}
      {hasAll && <Arrows checkouts={checkouts} heights={heights} />}
    </>
  );
});

/** What the game adds to the 3D store, only while the user drives in it: from above one doesn't see where the products and the stars are. */
const GameGoods = observer(function GameGoods({ game, walk, places }) {
  return game.isShopping ? <Goods game={game} drive={walk.drive} places={places} /> : null;
});

export default GameGoods;
