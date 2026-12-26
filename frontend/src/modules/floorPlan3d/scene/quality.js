// How much detail the 3D map draws: `high` for ordinary PCs, `low` for phones and weak PCs. Picked once per page load
// and only ever lowered after that (see FrameWatch).

const LEVELS = {
  high: { name: 'high', dpr: 2, standard: true, shadows: true, antialias: true, singleProducts: true },
  low: { name: 'low', dpr: 2, standard: false, shadows: false, antialias: true, singleProducts: false },
};
const MIN_DPR = 1;

// For testing: `high` / `low` in localStorage forces a level and turns the automatic lowering off.
const FORCE_KEY = 'super.map3dQuality';

function forcedLevel() {
  try {
    return LEVELS[window.localStorage.getItem(FORCE_KEY)] ?? null;
  } catch {
    return null; // storage is blocked
  }
}

/** The name of the graphics card, or null when 3D can't be drawn at all. */
function probeGpu() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow only a few contexts
  return name;
}

let current; // undefined = not picked yet; null = no 3D on this device

/** The level to draw with (null = this device can't draw 3D). */
export function pickQuality() {
  if (current !== undefined) return current;
  const gpu = probeGpu();
  if (gpu === null) {
    current = null;
    return current;
  }
  const forced = forcedLevel();
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const weak = software
    || window.matchMedia('(pointer: coarse)').matches
    || (navigator.hardwareConcurrency ?? 8) <= 4
    || (navigator.deviceMemory ?? 8) <= 4;
  const level = forced ?? (weak ? LEVELS.low : LEVELS.high);
  current = { ...level, forced: Boolean(forced), antialias: level.antialias && !software };
  return current;
}

/** One step down: fewer pixels first, then the low level; null = nothing left to lower. */
export function lowerQuality(quality) {
  const screen = window.devicePixelRatio || 1;
  const dpr = Math.min(quality.dpr, screen);
  let next = null;
  if (dpr > 1.25) next = { ...quality, dpr: Math.max(MIN_DPR, dpr * 0.7) };
  else if (quality.name === 'high') next = { ...LEVELS.low, dpr, antialias: quality.antialias }; // antialias is fixed with the canvas
  if (next) current = next;
  return next;
}

const SLOW_MS = 30; // a frame longer than this is slow (about 33 per second)
const SAMPLE = 40; // frames in a row to judge by
const MAX_GAP_MS = 400; // longer = the map stood still in between, not a slow frame

/** Watches the time between frames while the map moves; `add` returns true when it is too slow. */
export class FrameWatch {
  times = [];
  last = 0;

  add(now) {
    const ms = now - this.last;
    this.last = now;
    if (ms > MAX_GAP_MS) {
      this.times.length = 0;
      return false;
    }
    this.times.push(ms);
    if (this.times.length < SAMPLE) return false;
    const median = [...this.times].sort((a, b) => a - b)[SAMPLE / 2];
    this.times.length = 0;
    return median > SLOW_MS;
  }
}
