import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { reaction } from 'mobx';
import { MathUtils } from 'three';
import { makeCart } from './cartShapes.js';
import { PITCH, between, eyesAt, eyesFov, poseOf, setPose } from './flight.js';
import { EYES, calm, figureScale, isInHead } from './view.js';

const DOWN_S = 2.8; // from the map to the eyes
const TAKE_OVER_S = 0.7; // from the walk along the dots to driving oneself
const IN_STORE = 5; // lower than this the camera is among the furniture
const LOOK_S = 1.3; // from the way to the shelf, at the end
const SHELF_LOOK = 2.6; // height of what one then looks at
const TURN = 7; // how quickly the walker turns
const TURN_AROUND = 2.6; // at most, per second, before setting off from where the user has driven to
const STEPS = 1.9; // per second
const BOB = 0.035;
const STRIDE = 2.8; // units, when the user drives

const shortWay = (angle) => MathUtils.euclideanModulo(angle + Math.PI, 2 * Math.PI) - Math.PI;

/**
 * The walk along the dots as the walker sees it, with a cart: from the map down to the eyes, along the way, a look at the shelf.
 * With reduced motion only the flight down and the bobbing are left out: the walk itself is what the user has asked for.
 * Or the user drives the cart (`drive`, walk/Drive.js). The camera is CameraRig's again when both are null; the cart then goes away.
 */
export default function FirstPerson({ trip, drive, quality }) {
  const { camera, size, invalidate } = useThree();
  const cart = useMemo(() => makeCart({ standard: quality.standard }), [quality.standard]);
  useEffect(() => () => cart.dispose(), [cart]);
  const state = useRef({ ride: null, grown: 0, body: { x: 0, y: 0, heading: 0 } }).current;
  useEffect(() => invalidate(), [trip, drive, size, cart, invalidate]);
  // The map draws no frames by itself: the first one after a button or key
  useEffect(() => (drive ? reaction(() => [drive.going, drive.backing, drive.turning, drive.rest], () => invalidate()) : undefined), [drive, invalidate]);

  useFrame((_, seconds) => {
    const dt = Math.min(seconds, 0.1); // the first frame after a still map, or a hidden page, comes late
    const { root, hands, sides } = cart;
    const { body } = state;
    const ride = trip ?? drive;
    if (ride && state.ride !== ride) {
      const isStart = ride.walked === 0;
      const inHead = isInHead(camera, ride.here); // already: from the dots to driving, or back
      const downS = inHead ? TAKE_OVER_S : DOWN_S;
      const high = !inHead && camera.position.y < IN_STORE; // the walk again: from the shelf back to its start
      Object.assign(state, { from: poseOf(camera), high, downS, down: isStart && !calm() ? 0 : downS });
      // From where it is: a broken canvas is replaced also in the middle of a walk
      if (trip) Object.assign(state, { time: trip.timeAt(trip.walked), look: trip.isDone ? LOOK_S : 0 });
      // From driving to the dots: the camera and the cart turn together, then they set off
      state.isTurning = Boolean(trip) && inHead && !calm();
      if (state.isTurning) state.down = downS;
      else body.heading = trip ? trip.headingAt(trip.walked) : drive.startHeading;
    }
    state.ride = ride;
    state.grown = MathUtils.clamp(state.grown + (ride ? dt / 0.6 : -dt / 0.3), 0, 1);

    if (trip) {
      if (state.down < state.downS) state.down += dt;
      else if (trip.walked < trip.length && !state.isTurning) state.time += dt;
      const walked = trip.walkedAt(state.time);
      const speed = Math.min(1, (walked - trip.walked) / Math.max(dt, 0.001) / 4);
      trip.walked = walked;
      Object.assign(body, trip.at(walked));
      const turn = shortWay(trip.headingAt(walked) - body.heading);
      const eased = turn * (1 - Math.exp(-dt * TURN));
      if (state.isTurning) {
        body.heading += MathUtils.clamp(eased, -TURN_AROUND * dt, TURN_AROUND * dt);
        state.isTurning = Math.abs(turn) > 0.3;
      } else body.heading += eased;
      const isThere = walked >= trip.length;
      if (isThere && state.look < LOOK_S && state.down >= state.downS) state.look += dt;
      if (isThere && state.look >= LOOK_S && !trip.isDone) trip.finish();

      // Only the head turns to the shelf; the cart stays in the aisle
      const look = MathUtils.smootherstep(state.look, 0, LOOK_S);
      const { goal } = trip;
      const side = shortWay(Math.atan2(goal.x - body.x, goal.y - body.y) - body.heading);
      const shelfPitch = Math.atan2(SHELF_LOOK - EYES, Math.hypot(goal.x - body.x, goal.y - body.y));
      const bob = calm() ? 0 : BOB * speed * Math.sin(state.time * STEPS * 2 * Math.PI);
      const eyes = eyesAt(body.x, EYES + bob, body.y, body.heading + side * look, MathUtils.lerp(PITCH, shelfPitch, look), eyesFov(size));
      setPose(camera, between(state.from, eyes, state.down / state.downS, state.high));
      if (!isThere || state.look < LOOK_S || Math.abs(turn) > 0.002) invalidate();
    } else if (drive) {
      const isDown = state.down >= state.downS;
      if (isDown && !drive.isReady) drive.arrive();
      if (!isDown) state.down += dt;
      else if (drive.isMoving) drive.step(dt);
      Object.assign(body, drive.here);
      const bob = calm() ? 0 : BOB * Math.min(1, Math.abs(drive.speed) / 4) * Math.sin((drive.walked / STRIDE) * 2 * Math.PI);
      const eyes = eyesAt(body.x, EYES + bob, body.y, body.heading, PITCH, eyesFov(size));
      setPose(camera, between(state.from, eyes, state.down / state.downS, state.high));
      if (!isDown || drive.isMoving) invalidate();
    }

    root.visible = state.grown > 0;
    root.position.set(body.x, 0, body.y);
    root.rotation.y = body.heading;
    // As large as the figure behind it, which is drawn larger when seen from far
    root.scale.setScalar(Math.max(0.001, MathUtils.smoothstep(state.grown, 0, 1) * figureScale(camera, size, body.x, body.y)));
    hands.visible = isInHead(camera, body);
    sides.forEach(({ side, group }) => { group.visible = drive?.busyHand !== side; });
    if (state.grown > 0 && state.grown < 1) invalidate();
  }, -3); // before CameraRig

  return <primitive object={cart.root} />;
}
