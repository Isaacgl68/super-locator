import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Box3, Matrix4, Ray, Raycaster, Vector2, Vector3 } from 'three';

const TAP_PX = 6; // a press that moves less than this is a tap

/**
 * Which plan item is under the mouse, or tapped. Tested against one box per plan item, not its many parts.
 * @param {(hover: { id: string, x: number, y: number, now?: boolean }|null) => void} onHover x, y = px in the canvas; now = tapped
 */
export default function Picker({ places, onHover }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const raycaster = new Raycaster();
    const point = new Vector2();
    const ray = new Ray();
    const hit = new Vector3();
    const targets = places.map(({ item, frame, height }) => ({
      id: item.id,
      frame,
      inverse: new Matrix4().copy(frame).invert(),
      box: new Box3(
        new Vector3(-item.width / 2, 0, -item.height / 2),
        new Vector3(item.width / 2, height, item.height / 2),
      ),
    }));

    const pick = (e) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      point.set((x / r.width) * 2 - 1, 1 - (y / r.height) * 2);
      raycaster.setFromCamera(point, camera);
      let nearest = Infinity;
      let id = null;
      for (const t of targets) {
        if (!ray.copy(raycaster.ray).applyMatrix4(t.inverse).intersectBox(t.box, hit)) continue;
        const distance = hit.applyMatrix4(t.frame).distanceToSquared(raycaster.ray.origin);
        if (distance < nearest) [nearest, id] = [distance, t.id];
      }
      return id === null ? null : { id, x, y };
    };

    let press = null; // where the one finger or button went down
    let fingers = 0;
    const onDown = (e) => {
      fingers++;
      press = fingers === 1 ? { x: e.clientX, y: e.clientY } : null;
    };
    const onUp = (e) => {
      fingers = Math.max(0, fingers - 1);
      if (e.type === 'pointerup' && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < TAP_PX) {
        const found = pick(e);
        onHover(found && { ...found, now: true });
      }
      press = null;
    };
    const onMove = (e) => { if (e.pointerType === 'mouse' && !e.buttons) onHover(pick(e)); };
    const onLeave = (e) => { if (e.pointerType === 'mouse') onHover(null); };
    const listeners = { pointerdown: onDown, pointerup: onUp, pointercancel: onUp, pointermove: onMove, pointerleave: onLeave };
    Object.entries(listeners).forEach(([type, fn]) => el.addEventListener(type, fn));
    return () => Object.entries(listeners).forEach(([type, fn]) => el.removeEventListener(type, fn));
  }, [camera, gl, places, onHover]);
  return null;
}
