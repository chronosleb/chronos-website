// The lab's machines on the homepage: their pictures are the exhibits' films (32
// each, on a clear ground), drawn on one canvas each.
import { fit, loaded, still } from "./shots.js";
import { Pictures, draw, light } from "../redesign/pictures.js";
import { watchVisibility } from "../visibility.js";
// The picture every machine has ready before it's needed: about where it stands
// when its colour slides in; for the glove, the one its drawing is of (lab.js).
export const ready = (name) => (name === "glove" ? 10 : 9);
const machine = (name, rank, changed, after) =>
  Promise.all([loaded(() => import("./machine-frames.js")), after]).then(
    ([{ film }]) =>
      new Pictures(film(name), {
        rank,
        changed,
        stills: [ready(name)],
        glides: !still,
        skip: 2,
      }),
  );
/** Whether an element is on the screen or a screen away from it. */
export function nearby(el, margin = "100%", arrives = () => {}) {
  let near = false;
  watchVisibility(el, { rootMargin: `${margin} 0px` }, (visible) => {
    near = visible;
    if (near) arrives();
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
/** A picture that came late fades in, instead of popping up. */
export function appear(stage) {
  stage.late = false;
  stage.canvas.animate([{ opacity: 0 }, { opacity: 1 }], 220);
}
/** One machine on one canvas. `draw(t)` shows it at a moment of its work (0 to 1). Its pictures come `after` a promise. */
export class Stage {
  constructor(canvas, name, rank, max = 1400, after = undefined) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.max = max;
    this.key = "";
    const changed = () => {
      this.key = "";
      this.ready?.();
    };
    this.pictures = null; // once the list of them is here
    machine(name, rank, changed, after).then((pictures) => {
      this.pictures = pictures;
      changed();
    });
  }
  draw(t, to = t) {
    const big = fit(this.canvas, light() ? Math.min(800, this.max) : this.max),
      film = this.pictures,
      p = film?.pick(t * film.last, to * film.last);
    if (!p) this.late = true;
    if (!p || (p.key === this.key && !big)) return;
    if (this.late) appear(this);
    this.key = p.key;
    show(this.ctx, film, t, to);
  }
}
