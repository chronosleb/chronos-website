// The lab's machines on the homepage: their pictures are the exhibits' films (32
// each, on a clear ground), drawn on one canvas each.
import { fit } from "./shots.js";
import { Pictures, draw, light } from "../redesign/pictures.js";
import { watchVisibility } from "../visibility.js";
const urls = import.meta.glob(
  "../../assets/exhibits/{software,mechanism,robot,print,glove}/*.avif",
  { eager: true, query: "?url", import: "default" },
);
const maps = import.meta.glob(
  "../../assets/motion/{software,mechanism,robot,print,glove}.webp",
  { eager: true, query: "?url", import: "default" },
);
const frames = (name) =>
  Object.keys(urls)
    .filter((p) => p.includes(`/${name}/`))
    .sort()
    .map((p) => urls[p]);
const motion = (name) =>
  Object.entries(maps).find(([p]) => p.endsWith(`/${name}.webp`))?.[1];
const machine = (name, rank, changed) =>
  new Pictures(
    { frames: frames(name), motion: motion(name) },
    { rank, changed, skip: 2 },
  );
/** Whether an element is on the screen or a screen away from it. */
export function nearby(el, margin = "100%") {
  let near = false;
  watchVisibility(el, { rootMargin: `${margin} 0px` }, (visible) => {
    near = visible;
  });
  return () => near;
}
/** The picture at `t` (0 to 1) on its way to `to`, drawn whole on a clear canvas. Returns what was drawn, or null when it's not here yet. */
export function show(ctx, pictures, t, to = t, { clear = true, box } = {}) {
  const p = pictures.pick(t * pictures.last, to * pictures.last);
  if (!p) return null;
  if (clear) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  draw(ctx, p, { box });
  return p.key;
}
/** One machine on one canvas. `draw(t)` shows it at a moment of its work (0 to 1). */
export class Stage {
  constructor(canvas, name, rank, max = 1400) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.max = max;
    this.key = "";
    this.pictures = machine(name, rank, () => {
      this.key = "";
      this.ready?.();
    });
  }
  draw(t, to = t) {
    const big = fit(this.canvas, light() ? Math.min(800, this.max) : this.max),
      p = this.pictures.pick(t * this.pictures.last, to * this.pictures.last);
    if (!p || (p.key === this.key && !big)) return;
    this.key = p.key;
    show(this.ctx, this.pictures, t, to);
  }
}
