// A turntable draws one exhibit's 32 frames (src/assets/exhibits/<kind>/,
// via exhibit-frames.js) on a canvas, picked by a position from 0 to 1. It
// glides to that position rather than jumping, so an object plays on a
// moment when the scrolling, or the pointer, stops (glide.js).
import { GLIDE, SETTLE, glide, mix, onFrame } from "./glide.js";

const clamp = (v) => Math.min(1, Math.max(0, v));
/** Under a pointer, a turntable keeps up closer than with the scroll. */
export const HAND = 9;

// A page's turntables load through one queue: two frames for each, then the
// rest for the one nearest the middle of the screen, so the object being
// looked at is the first to have them all and move smoothly.
const waiting = new Set();
let loading = 0;

const away = ({ canvas }) => {
  const r = canvas.getBoundingClientRect();
  return Math.hypot(
    r.left + (r.width - innerWidth) / 2,
    r.top + (r.height - innerHeight) / 2,
  );
};

function load() {
  while (loading < 8 && waiting.size) {
    const tables = [...waiting];
    const table =
      tables.find((t) => t.order.length > t.frames.length - 2) ??
      tables.reduce((a, b) => (away(b) < away(a) ? b : a));
    const frame = table.frames[table.order.shift()];
    if (!table.order.length) waiting.delete(table);
    const image = new Image();
    image.decoding = "async";
    image.src = frame.url;
    loading++;
    image
      .decode()
      .then(() => {
        frame.image = image;
        table.paint(true);
      })
      .catch(() => {})
      .finally(() => {
        loading--;
        load();
      });
  }
}

/**
 * One exhibit's frames on a canvas, by a position from 0 to 1: `t` is where
 * it's asked to be, `at` where it is.
 */
export class Turntable {
  constructor(canvas, urls, rate = GLIDE) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.frames = urls.map((url) => ({ url, image: null }));
    this.rate = rate;
    this.t = this.at = 0.5;
    this.asked = 0; // when it was last asked to move
    this.raf = 0;
    this.time = 0;
    this.drawn = "";
    new ResizeObserver(() => this.paint(true)).observe(canvas);
    // Coarse to fine: every 16th frame first, so there's always one to show.
    this.order = [];
    for (const stride of [16, 8, 4, 2, 1])
      for (let i = 0; i < this.frames.length; i += stride)
        if (!this.order.includes(i)) this.order.push(i);
    waiting.add(this);
    load();
  }

  set(t) {
    t = clamp(t);
    if (t === this.t && this.asked) return;
    this.t = t;
    // The first time, it's simply there.
    if (!this.asked) this.at = t;
    this.asked = performance.now();
    this.wake();
  }

  wake() {
    this.raf ||= requestAnimationFrame((time) => this.step(time));
  }

  step(time) {
    this.raf = 0;
    const seconds = this.time ? Math.min(0.05, (time - this.time) / 1000) : 0;
    this.time = time;
    const last = this.frames.length - 1;
    const resting = time - this.asked > SETTLE;
    const goal = resting ? onFrame(this.t, last) : this.t;
    this.at = glide(this.at, goal, seconds, this.rate);
    const there = Math.abs(goal - this.at) * last < 0.02;
    if (there) this.at = goal;
    this.paint(false);
    if (there && resting) this.time = 0;
    else this.wake();
  }

  paint(force) {
    const n = this.frames.length;
    const pos = this.at * (n - 1);
    // Between two frames, a mix of both; otherwise the nearest there is.
    let part = pos % 1;
    let image = this.frames[Math.floor(pos)].image;
    let next = this.frames[Math.ceil(pos)].image;
    if (!image || !next || part < 0.02 || part > 0.98) {
      const want = Math.round(pos);
      part = 0;
      image = next = null;
      for (let d = 0; d < n && !image; d++)
        image = this.frames[want - d]?.image || this.frames[want + d]?.image;
    }
    if (!image) return;
    const drawn = image.src + part.toFixed(2);
    if (!force && drawn === this.drawn) return;
    this.drawn = drawn;
    const c = this.canvas;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(c.clientWidth * ratio);
    const h = Math.round(c.clientHeight * ratio);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const s = Math.min(w / image.naturalWidth, h / image.naturalHeight);
    const dw = image.naturalWidth * s;
    const dh = image.naturalHeight * s;
    const box = [(w - dw) / 2, (h - dh) / 2, dw, dh];
    mix(this.context, image, next, part, ...box);
    c.classList.add("on");
  }
}
