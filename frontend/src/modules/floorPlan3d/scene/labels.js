import {
  CanvasTexture, Color, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3,
} from 'three';

// The names over the furniture and the pins on what was found: one texture with all of them, one draw call.
// They keep their size on the screen; names that would cover others are left out.

const SCALE = 2; // texture px per screen px
const TEXTURE_WIDTH = 2048;
const FONT = "600 13px 'Assistant Variable', 'Segoe UI', Arial, sans-serif";
const LABEL_HEIGHT = 24;
const MAX_TEXT = 190; // px, longer names end with …
const GAP = 4; // px between names
const FIT = 0.55; // a name shows when its plan item is at least this much of the name's length on the screen
const PIN = { width: 34, height: 44 };
const FOUND_COLOR = '#ffd23f'; // as the result line over the map
const PIN_COLOR = '#d50000';
const FADE_PER_FRAME = 0.2;

const isHebrew = (text) => /[\u0590-\u05ff]/.test(text);

function shorten(ctx, text) {
  if (ctx.measureText(text).width <= MAX_TEXT) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > MAX_TEXT) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

function drawPin(ctx, x, y) {
  const { width: w, height: h } = PIN;
  const r = w / 2 - 3;
  const cx = x + w / 2;
  const cy = y + r + 3;
  ctx.beginPath();
  ctx.moveTo(cx, y + h - 2);
  ctx.quadraticCurveTo(cx - 4, cy + r + 5, cx - r * 0.82, cy + r * 0.57);
  ctx.arc(cx, cy, r, Math.PI * 0.81, Math.PI * 0.19);
  ctx.quadraticCurveTo(cx + 4, cy + r + 5, cx, y + h - 2);
  ctx.closePath();
  ctx.fillStyle = PIN_COLOR;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, 2 * Math.PI);
  ctx.fillStyle = 'white';
  ctx.fill();
}

/** Draws all the names into one texture; returns it with the place of each (texture px). */
function drawTexture(names) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = FONT;
  const wide = TEXTURE_WIDTH / SCALE;
  let x = PIN.width + 4;
  let y = 0;
  let rowHeight = PIN.height + 4;
  const rects = names.map(({ text }) => {
    const shown = shorten(ctx, text);
    const width = Math.ceil(ctx.measureText(shown).width) + 28;
    if (x + width > wide) {
      x = 0;
      y += rowHeight;
      rowHeight = LABEL_HEIGHT + 2;
    }
    const rect = { x, y, width, height: LABEL_HEIGHT, shown };
    x += width + 2;
    return rect;
  });
  canvas.width = TEXTURE_WIDTH;
  canvas.height = (y + rowHeight) * SCALE;
  ctx.scale(SCALE, SCALE);
  drawPin(ctx, 0, 0);
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  names.forEach(({ text, color }, i) => {
    const r = rects[i];
    const rtl = isHebrew(text);
    ctx.beginPath();
    ctx.roundRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2, 6);
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(22, 41, 28, 0.35)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rtl ? r.x + r.width - 11 : r.x + 11, r.y + r.height / 2, 4, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#16291c';
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'start';
    ctx.fillText(r.shown, rtl ? r.x + r.width - 20 : r.x + 20, r.y + r.height / 2 + 1);
  });
  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.premultiplyAlpha = true;
  return { texture, rects, height: canvas.height };
}

const vertexShader = /* glsl */ `
  attribute vec3 place;
  attribute vec4 area; // in the texture, 0-1
  attribute vec2 size; // px
  attribute float lift; // px above the place
  attribute float alpha;
  attribute vec3 tint;
  uniform vec2 screen; // px
  varying vec2 vUv;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vUv = area.xy + (position.xy + 0.5) * area.zw;
    vAlpha = alpha;
    vTint = tint;
    vec4 at = projectionMatrix * viewMatrix * vec4(place, 1.0);
    vec2 px = (at.xy / at.w * 0.5 + 0.5) * screen;
    px = floor(px - vec2(size.x * 0.5, 0.0) + 0.5) + vec2(0.0, lift); // whole px, else the text is blurred
    px += (position.xy + 0.5) * size;
    gl_Position = alpha < 0.01 || at.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(px / screen * 2.0 - 1.0, 0.0, 1.0);
  }`;
const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vAlpha;
  varying vec3 vTint;
  void main() {
    vec4 c = texture2D(map, vUv);
    gl_FragColor = vec4(c.rgb * vTint, c.a) * vAlpha;
  }`;

const at = new Vector3();
const overlaps = (a, b) => a.left < b.right + GAP && a.right > b.left - GAP && a.top < b.bottom + GAP && a.bottom > b.top - GAP;
const WHITE = [1, 1, 1];
const YELLOW = new Color(FOUND_COLOR).convertLinearToSRGB().toArray(); // the shader works with screen colors

export default class Labels {
  /**
   * @param {{ id: string, text: string, color: string, spots: Vector3[], length: number }[]} names
   *   spots = where the name can be, over the plan item: its middle, then others for one who stands beside it; length = its longer side
   */
  constructor(names) {
    this.names = names;
    const { texture, rects, height } = drawTexture(names);
    this.texture = texture;
    this.rects = rects;
    this.textureHeight = height;
    this.shown = new Set();
    this.spot = names.map(() => 0); // which of its spots a name is at
    this.material = new ShaderMaterial({
      uniforms: { map: { value: texture }, screen: { value: new Vector2(1, 1) } },
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new Mesh(undefined, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.setFound([]);
  }

  /** @param {{ id: string, at: Vector3, corners: Vector3[] }[]} pins on what was found (see pinsOf); id = the plan item */
  setFound(pins) {
    this.pins = pins;
    // The name of a found item is over its (first) pin
    const pinOf = new Map([...pins].reverse().map((p) => [p.id, p.at]));
    this.places = this.names.map((name, n) => pinOf.get(name.id) ?? name.spots[this.spot[n]]);
    this.found = new Set(pinOf.keys());
    const count = this.names.length + pins.length;
    const plane = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position);
    geometry.instanceCount = count;
    const attribute = (name, size) => {
      const a = new InstancedBufferAttribute(new Float32Array(count * size), size);
      geometry.setAttribute(name, a);
      return a;
    };
    const place = this.place = attribute('place', 3);
    const area = attribute('area', 4);
    const size = attribute('size', 2);
    const lift = attribute('lift', 1);
    const tint = attribute('tint', 3);
    this.alpha = attribute('alpha', 1);
    const put = (i, p, rect) => {
      place.setXYZ(i, p.x, p.y, p.z);
      // The texture is upside down for the graphics card
      area.setXYZW(i,
        (rect.x * SCALE) / TEXTURE_WIDTH, 1 - ((rect.y + rect.height) * SCALE) / this.textureHeight,
        (rect.width * SCALE) / TEXTURE_WIDTH, (rect.height * SCALE) / this.textureHeight);
      size.setXY(i, rect.width, rect.height);
    };
    // Pins first, so the names are over them
    pins.forEach((p, i) => {
      put(i, p.at, { x: 0, y: 0, ...PIN });
      tint.setXYZ(i, ...WHITE);
      this.alpha.setX(i, 1);
    });
    this.firstName = pins.length;
    this.names.forEach((name, n) => {
      const i = this.firstName + n;
      const isFound = this.found.has(name.id);
      put(i, this.places[n], this.rects[n]);
      lift.setX(i, isFound ? PIN.height + 2 : 2);
      tint.setXYZ(i, ...(isFound ? YELLOW : WHITE));
      this.alpha.setX(i, this.shown.has(name.id) ? 1 : 0);
    });
    this.mesh.geometry.dispose();
    this.mesh.geometry = geometry;
  }

  /**
   * Picks the names that have room, for where the camera is now. Returns true while some still fade in or out.
   * @param {{ onlyFound?: boolean, sight?: import('./sight.js').default, cart?: object }} [seen] sight = by one who stands in the store: without
   *   the names of what is hidden; cart = the part of the screen (px) without names: { left, right, top, bottom }
   */
  update(camera, { width, height }, { onlyFound = false, sight = null, cart = null } = {}) {
    this.material.uniforms.screen.value.set(width, height);
    const pxPerUnit = height / (2 * Math.tan((camera.fov * Math.PI) / 360)); // at distance 1
    const candidates = [];
    this.names.forEach((name, n) => {
      if (onlyFound && !this.found.has(name.id)) return;
      const { width: w, height: h } = this.rects[n];
      const found = this.found.has(name.id);
      /** Its area on the screen at a place; null = it can't be there. */
      const areaAt = (place) => {
        at.copy(place).applyMatrix4(camera.matrixWorldInverse);
        const distance = -at.z;
        if (distance <= 1) return null;
        if (!found && (name.length * pxPerUnit) / distance < w * FIT) return null;
        at.applyMatrix4(camera.projectionMatrix);
        const x = (at.x * 0.5 + 0.5) * width;
        const y = (0.5 - at.y * 0.5) * height - (found ? PIN.height : 0);
        // Not cut off at the sides, except what was found
        const cut = found ? -w / 2 : w / 2;
        if (x < cut || x > width - cut || y < h || y > height + h) return null;
        const area = { distance, left: x - w / 2, right: x + w / 2, top: y - h, bottom: y };
        if (found || !sight) return area;
        return (cart && overlaps(area, cart)) || !sight.sees(camera.position, place, name.id) ? null : area;
      };
      let area = null;
      if (found) area = areaAt(this.places[n]);
      else {
        // Where it is now, if it can stay there. To another place it goes only when it has faded out
        const now = this.spot[n];
        const spot = (sight ? [now, ...name.spots.keys()] : [0]).find((i) => { area = areaAt(name.spots[i]); return area; });
        if (area && spot !== now) {
          if (this.alpha.getX(this.firstName + n) > 0) return;
          this.spot[n] = spot;
          const { x, y, z } = this.places[n] = name.spots[spot];
          this.place.setXYZ(this.firstName + n, x, y, z);
          this.place.needsUpdate = true;
        }
      }
      if (area) candidates.push({ id: name.id, found, was: this.shown.has(name.id), ...area });
    });
    // What was found, then those that already show (so names don't jump), then the nearest
    candidates.sort((a, b) => b.found - a.found || b.was - a.was || a.distance - b.distance);
    const pinned = this.pins.map((pin) => this.areaOf(pin, camera, width, height)); // no other names over what was found
    const taken = [];
    this.shown = new Set();
    for (const c of candidates) {
      if (taken.some((t) => overlaps(c, t)) || (!c.found && pinned.some((p) => overlaps(c, p)))) continue;
      taken.push(c);
      this.shown.add(c.id);
    }
    let fading = false;
    this.names.forEach((name, n) => {
      const i = this.firstName + n;
      const now = this.alpha.getX(i);
      const goal = this.shown.has(name.id) ? 1 : 0;
      if (now === goal) return;
      fading = true;
      this.alpha.setX(i, goal > now ? Math.min(goal, now + FADE_PER_FRAME) : Math.max(goal, now - FADE_PER_FRAME));
    });
    if (fading) this.alpha.needsUpdate = true;
    return fading;
  }

  /** The part of the screen (px) that a found part and its pin take. */
  areaOf({ corners }, camera, width, height) {
    const area = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const corner of corners) {
      at.copy(corner).applyMatrix4(camera.matrixWorldInverse);
      if (at.z > -1) continue; // behind the camera
      at.applyMatrix4(camera.projectionMatrix);
      const x = (at.x * 0.5 + 0.5) * width;
      const y = (0.5 - at.y * 0.5) * height;
      area.left = Math.min(area.left, x);
      area.right = Math.max(area.right, x);
      area.top = Math.min(area.top, y - PIN.height);
      area.bottom = Math.max(area.bottom, y);
    }
    return area;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
