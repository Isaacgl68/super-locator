import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils } from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { between, poseOf, poseOfView, setPose } from './flight.js';
import turnOutside from './turnOutside.js';
import { FRONT, MAX_POLAR, MIN_DISTANCE, MIN_POLAR, ViewMove, applyView, calm, currentView, fitDepth, viewOf, viewOfFound } from './view.js';

const HEIGHT = 4; // of the furniture, to have it all in view
const UP_S = 2.2; // from the walker's eyes back to the map
const FAR_AWAY = 1.25; // how far one can go: times the distance that shows the whole floor
const FOUND_POLAR = { min: MathUtils.degToRad(30), max: MathUtils.degToRad(60) }; // looking at what was found
const margins = ({ width }) => (width < 500 ? { x: 14, top: 64, bottom: 28 } : { x: 48, top: 44, bottom: 36 });

/**
 * The camera and how it is moved: by hand (map controls), by the buttons (the handle given to `onReady`) and by itself to
 * the whole floor or to what was found. Until the user moves it, it also follows the size of the canvas.
 * @param {object} floor its size
 * @param {object|null} foundBox the box around what was found (see viewOf); null = show the whole floor
 * @param {boolean} taken FirstPerson moves the camera now; afterwards it goes back up to the map
 * @param {() => void} onMove the camera moves
 */
export default function CameraRig({ floor, foundBox, taken, onReady, onMove }) {
  const { camera, gl, size, invalidate } = useThree();
  // before = the view of the map when the camera was taken, byHand = the user had chosen it, box = foundBox then; flight = on its way back from there
  // auto = the camera shows what it chose itself; azimuth = the side it then shows the whole floor from
  const state = useRef({ move: null, auto: true, started: false, azimuth: 0, before: null, byHand: false, box: null, flight: null }).current;
  const controls = useMemo(() => new MapControls(camera), [camera]);

  const whole = useCallback((azimuth) => viewOf(
    { left: 0, right: floor.width, top: 0, bottom: floor.height, height: HEIGHT }, size, { ...FRONT, azimuth }, margins(size),
  ), [floor.width, floor.height, size]);
  const farthest = useMemo(() => Math.max(whole(0).distance, whole(Math.PI / 2).distance) * FAR_AWAY, [whole]);

  // Before the controls are connected (below)
  useEffect(() => turnOutside(controls, camera, gl.domElement, { width: floor.width, height: floor.height }),
    [controls, camera, gl, floor.width, floor.height]);

  useEffect(() => {
    controls.connect(gl.domElement);
    controls.listenToKeyEvents(gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.14;
    controls.zoomToCursor = true;
    controls.zoomSpeed = 1.4;
    controls.rotateSpeed = 0.6;
    controls.minPolarAngle = MIN_POLAR;
    controls.maxPolarAngle = MAX_POLAR;
    controls.minDistance = MIN_DISTANCE;
    const onStart = () => {
      state.move = null;
      state.auto = false;
    };
    const onChange = () => invalidate();
    controls.addEventListener('start', onStart);
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('change', onChange);
      controls.stopListenToKeyEvents();
      controls.disconnect();
    };
  }, [controls, gl, invalidate, state]);

  useEffect(() => { controls.maxDistance = farthest; }, [controls, farthest]);

  // Where it goes by itself: to what was found, from the side the user looks from, else to the whole store.
  const automatic = (turn = 0) => {
    if (!foundBox) return whole(state.azimuth);
    const { polar, azimuth } = state.before ?? (state.started ? state.move?.to ?? currentView(camera, controls.target) : FRONT);
    const angles = { polar: MathUtils.clamp(polar, FOUND_POLAR.min, FOUND_POLAR.max), azimuth: azimuth + turn };
    const view = viewOfFound(foundBox, size, angles, margins(size));
    return { ...view, distance: Math.min(view.distance, farthest) };
  };

  const goTo = (view, ms) => {
    if (calm()) {
      state.move = null;
      applyView(camera, controls.target, view);
    } else {
      state.move = new ViewMove(currentView(camera, controls.target), view, performance.now(), ms);
    }
    invalidate();
  };

  // The camera is the map's again
  const land = (view) => {
    state.flight = null;
    controls.enabled = true;
    setPose(camera, poseOfView(camera, view, applyView));
    applyView(camera, controls.target, view);
  };

  // Another floor, something found, or the search cleared; the camera taken for the walk or given back
  useLayoutEffect(() => {
    if (taken) {
      if (!state.started) applyView(camera, controls.target, automatic()); // the map just opened for the walk
      if (!state.before) {
        state.before = state.flight?.view ?? state.move?.to ?? currentView(camera, controls.target);
        state.byHand = !state.auto;
        state.box = foundBox;
      }
      Object.assign(state, { move: null, flight: null, started: true });
      controls.enabled = false;
      return;
    }
    if (state.before) {
      // The user's own view again, if what was found and the way to it are the same (not after driving elsewhere)
      const isSame = state.byHand && foundBox && JSON.stringify(foundBox) === JSON.stringify(state.box);
      const view = isSame ? state.before : automatic();
      state.before = null;
      state.auto = !isSame;
      if (calm()) land(view);
      else state.flight = { from: poseOf(camera), to: poseOfView(camera, view, applyView), view, time: 0 };
      invalidate();
      return;
    }
    if (state.flight) land(state.flight.view);
    state.azimuth = 0;
    const view = automatic();
    if (!state.started) {
      // Opens from above, like the flat map, and leans down to the front view
      applyView(camera, controls.target, { ...view, polar: MIN_POLAR });
    }
    goTo(view, state.started ? undefined : 950);
    state.started = true;
    state.auto = true;
  }, [floor.id, foundBox, taken]); // eslint-disable-line react-hooks/exhaustive-deps

  // Another canvas size: keep showing the same, until the user has moved the camera
  useLayoutEffect(() => {
    if (!state.auto || state.before) return;
    if (state.flight) land(state.flight.view);
    const view = automatic();
    if (state.move) state.move = new ViewMove(currentView(camera, controls.target), view, performance.now());
    else applyView(camera, controls.target, view);
    invalidate();
  }, [size]); // eslint-disable-line react-hooks/exhaustive-deps

  // For the buttons. A second press while it still moves goes on from where the first one ends.
  useEffect(() => {
    const from = () => state.flight?.view ?? state.move?.to ?? currentView(camera, controls.target);
    const byHand = (view) => {
      state.auto = false;
      if (state.flight) land(state.flight.view);
      goTo(view, 320);
    };
    onReady({
      zoomBy: (k) => {
        const view = from();
        byHand({ ...view, distance: MathUtils.clamp(view.distance / k, MIN_DISTANCE, farthest) });
      },
      turnBy: (degrees) => {
        const turn = MathUtils.degToRad(degrees);
        if (state.auto) { // still all in view from the other side
          state.azimuth += turn;
          if (state.flight) land(state.flight.view);
          goTo(automatic(turn), 450);
          return;
        }
        const view = from();
        byHand({ ...view, azimuth: view.azimuth + turn });
      },
      stats: () => ({ ...gl.info.render }), // draw calls and triangles of the last frame, for tests
      front: () => {
        state.azimuth = 0;
        if (state.flight) land(state.flight.view);
        goTo(whole(0));
        state.auto = !foundBox; // else a new canvas size would go back to what was found
      },
    });
    return () => onReady(null);
  }, [camera, gl, controls, whole, farthest, foundBox, onReady]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, seconds) => {
    const { target } = controls;
    if (state.flight) {
      const { flight } = state;
      flight.time += Math.min(seconds, 0.1);
      if (flight.time < UP_S) setPose(camera, between(flight.from, flight.to, flight.time / UP_S));
      else land(flight.view);
      invalidate();
    } else if (state.before) {
      // FirstPerson has put it where the walker's eyes are
    } else if (state.move) {
      const view = state.move.at(performance.now());
      applyView(camera, target, view);
      if (view.done) state.move = null;
      invalidate();
    } else {
      controls.update();
      // Keep looking at the store
      const x = MathUtils.clamp(target.x, 0, floor.width);
      const z = MathUtils.clamp(target.z, 0, floor.height);
      if (x !== target.x || z !== target.z) {
        camera.position.x += x - target.x;
        camera.position.z += z - target.z;
        target.x = x;
        target.z = z;
      }
    }
    fitDepth(camera, floor, state.before || state.flight ? 0.15 : 1);
    camera.updateMatrixWorld();
    const place = camera.matrixWorld.elements.join();
    if (place !== state.place) {
      if (state.place) onMove();
      state.place = place;
    }
  }, -2); // before the labels, which follow the camera

  return null;
}
