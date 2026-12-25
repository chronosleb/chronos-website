// A turntable draws one exhibit's 32 frames (src/assets/exhibits/<kind>/,
// via exhibit-frames.js) on a canvas, picked by a position from 0 to 1. It
// glides to that position rather than jumping, so an object plays on a
// moment when the scrolling, or the pointer, stops (glide.js), and draws the
// motion between the frames (pictures.js).
import { GLIDE, SETTLE, glide, onFrame } from "./glide.js";
import { Pictures, draw, light, pace } from "./pictures.js";

const clamp = (v) => Math.min(1, Math.max(0, v));
/** Under a pointer, a turntable keeps up closer than with the scroll. */
export const HAND = 9;

// How far a canvas is from the middle of the screen: the object being looked
// at gets its frames first. Asked often, so measured four times a second.
const away = (canvas) => {
  let far = 0;
  let measured = -Infinity;
  return () => {
    const now = performance.now();
    if (now - measured < 250) return far;
    measured = now;
    const r = canvas.getBoundingClientRect();
    far = Math.hypot(
      r.left + (r.width - innerWidth) / 2,
      r.top + (r.height - innerHeight) / 2,
    );
    return far;
  };
};

/**
 * One exhibit's frames on a canvas, by a position from 0 to 1: `t` is where
 * it's asked to be, `at` where it is.
 */
export class Turntable {
  constructor(canvas, film, rate = GLIDE) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.rate = rate;
    this.t = this.at = 0.5;
    this.asked = 0; // when it was last asked to move
    this.raf = 0;
    this.time = 0;
    this.drawn = null;
    this.pictures = new Pictures(film, {
      rank: away(canvas),
      changed: () => this.paint(),
    });
    new ResizeObserver(() => this.resize()).observe(canvas);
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
    const took = this.time ? (time - this.time) / 1000 : 0;
    this.time = time;
    if (took) pace(took);
    const { last } = this.pictures;
    const resting = time - this.asked > SETTLE;
    const goal = resting ? onFrame(this.t, last) : this.t;
    // With no pictures in between, a long glide would show its steps.
    const rate = light() ? Math.max(this.rate, 2 * GLIDE) : this.rate;
    this.at = glide(this.at, goal, Math.min(0.05, took), rate);
    const there = Math.abs(goal - this.at) * last < 0.02;
    if (there) this.at = goal;
    this.paint();
    if (there && resting) this.time = 0;
    else this.wake();
  }

  resize() {
    const c = this.canvas;
    const ratio = light() ? 1 : Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(c.clientWidth * ratio);
    const h = Math.round(c.clientHeight * ratio);
    if (!w || !h || (c.width === w && c.height === h)) return;
    c.width = w;
    c.height = h;
    this.sized = true;
    this.drawn = null;
    this.paint();
  }

  paint() {
    if (!this.sized) return;
    const { pictures } = this;
    const pick = pictures.pick(this.at * pictures.last, this.t * pictures.last);
    if (!pick || pick.key === this.drawn) return;
    this.drawn = pick.key;
    const { width, height } = this.canvas;
    this.context.clearRect(0, 0, width, height);
    draw(this.context, pick);
    this.canvas.classList.add("on");
  }
}
