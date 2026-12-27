import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils } from 'three';
import { makeCart } from './cartShapes.js';
import { between, eyesAt, eyesFov, poseOf, setPose } from './flight.js';
import { EYES, calm, figureScale, isInHead } from './view.js';

const PITCH = -0.27; // looks a little down: the way, the cart and the hands
const DOWN_S = 2.8; // from the map to the eyes
const LOOK_S = 1.3; // from the way to the shelf, at the end
const SHELF_LOOK = 2.6; // height of what one then looks at
const TURN = 7; // how quickly the walker turns
const STEPS = 1.9; // per second
const BOB = 0.035;

const shortWay = (angle) => MathUtils.euclideanModulo(angle + Math.PI, 2 * Math.PI) - Math.PI;

/**
 * The walk along the dots as the walker sees it, with a cart: from the map down to the eyes, along the way, a look at the shelf.
 * The camera is CameraRig's again when `trip` (walk/Trip.js) is null; the cart then goes away.
 */
export default function FirstPerson({ trip, quality }) {
  const { camera, size, invalidate } = useThree();
  const cart = useMemo(() => makeCart({ standard: quality.standard }), [quality.standard]);
  useEffect(() => () => cart.dispose(), [cart]);
  const state = useRef({ trip: null, grown: 0, body: { x: 0, y: 0, heading: 0 } }).current;
  useEffect(() => invalidate(), [trip, size, cart, invalidate]);

  useFrame((_, seconds) => {
    const dt = Math.min(seconds, 0.1); // the first frame after a still map, or a hidden page, comes late
    const { root, hands } = cart;
    const { body } = state;
    if (trip && state.trip !== trip) {
      const isStart = trip.walked === 0;
      Object.assign(state, { from: poseOf(camera), down: isStart && !calm() ? 0 : DOWN_S, time: 0, look: 0 });
      if (calm() || !isStart) Object.assign(state, { time: Infinity, look: LOOK_S });
      body.heading = trip.headingAt(0);
    }
    state.trip = trip;
    state.grown = MathUtils.clamp(state.grown + (trip ? dt / 0.6 : -dt / 0.3), 0, 1);

    if (trip) {
      if (state.down < DOWN_S) state.down += dt;
      else if (trip.walked < trip.length) state.time += dt;
      const walked = trip.walkedAt(state.time);
      const speed = Math.min(1, (walked - trip.walked) / Math.max(dt, 0.001) / 4);
      trip.walked = walked;
      Object.assign(body, trip.at(walked));
      const turn = shortWay(trip.headingAt(walked) - body.heading);
      body.heading += state.time === Infinity ? turn : turn * (1 - Math.exp(-dt * TURN));
      const isThere = walked >= trip.length;
      if (isThere && state.look < LOOK_S && state.down >= DOWN_S) state.look += dt;

      // Only the head turns to the shelf; the cart stays in the aisle
      const look = MathUtils.smootherstep(state.look, 0, LOOK_S);
      const { goal } = trip;
      const side = shortWay(Math.atan2(goal.x - body.x, goal.y - body.y) - body.heading);
      const shelfPitch = Math.atan2(SHELF_LOOK - EYES, Math.hypot(goal.x - body.x, goal.y - body.y));
      const bob = calm() ? 0 : BOB * speed * Math.sin(state.time * STEPS * 2 * Math.PI);
      const eyes = eyesAt(body.x, EYES + bob, body.y, body.heading + side * look, MathUtils.lerp(PITCH, shelfPitch, look), eyesFov(size));
      setPose(camera, between(state.from, eyes, state.down / DOWN_S));
      if (!isThere || state.look < LOOK_S || Math.abs(turn) > 0.002) invalidate();
    }

    root.visible = state.grown > 0;
    root.position.set(body.x, 0, body.y);
    root.rotation.y = body.heading;
    // As large as the figure behind it, which is drawn larger when seen from far
    root.scale.setScalar(Math.max(0.001, MathUtils.smoothstep(state.grown, 0, 1) * figureScale(camera, size, body.x, body.y)));
    hands.visible = isInHead(camera, body);
    if (state.grown > 0 && state.grown < 1) invalidate();
  }, -3); // before CameraRig

  return <primitive object={cart.root} />;
}
