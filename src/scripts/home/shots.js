// The film's five shots, drawn as the film engine draws them (redesign/pictures.js),
// and what the homepage's canvases share.
import { Pictures, draw, light, pace } from "../redesign/pictures.js";
import { watchVisibility } from "../visibility.js";
export { draw, light, pace };
export const still =
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  Boolean(navigator.connection?.saveData);
const from = {
  wide: () => import("../journey-frames-wide.js"),
  tall: () => import("../journey-frames-tall.js"),
};
/** Load a script the page asks for later, with two more tries on a line that drops out. */
export const loaded = (load, tries = 3) =>
  load().catch((error) => {
    if (tries < 2) throw error;
    return new Promise((done) => setTimeout(done, 4500 - 1000 * tries)).then(
      () => loaded(load, tries - 1),
    );
  });
let opening = null;
/** Whether the opening has asked for its own stills: everything else waits for that. */
export const opened = () => Boolean(opening?.every((film) => film.settled));
/**
 * The five shots. `stills`: for each one, its pictures to have ready first.
 * `played`: the shot that plays by itself, whose pictures come in that order.
 */
export const shots = (shape, rank, changed, stills, played) =>
  loaded(from[shape]).then(({ default: f }) => {
    opening = f.frames.map(
      (frames, i) =>
        new Pictures(
          {
            frames,
            small: f.small[i],
            motion: f.motion[i],
            smallMotion: f.smallMotion[i],
          },
          {
            rank: () => rank(i),
            changed,
            stills: stills[i],
            from: i === played ? stills[i][0] : undefined,
            glides: !still,
            skip: 2,
          },
        ),
    );
    return opening;
  });
/** A canvas as sharp as it's shown, up to `max` pixels wide. True when it changed. */
export function fit(canvas, max = 1700) {
  const r = Math.min(
    devicePixelRatio || 1,
    2,
    max / Math.max(1, canvas.clientWidth),
  );
  const w = Math.round(canvas.clientWidth * r),
    h = Math.round(canvas.clientHeight * r);
  if (canvas.width === w && canvas.height === h) return false;
  canvas.width = w;
  canvas.height = h;
  return true;
}
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Runs `step(dt, time)` on every screen frame while the element is on screen. */
export function whileSeen(el, step) {
  let id = 0,
    last = 0,
    on = false;
  const tick = (t) => {
    const dt = last ? Math.min(0.065, (t - last) / 1000) : 0.016;
    if (last) pace((t - last) / 1000);
    last = t;
    step(dt, t);
    id = on ? requestAnimationFrame(tick) : 0;
  };
  const set = (v) => {
    on = v && !document.hidden;
    if (on && !id) {
      last = 0;
      id = requestAnimationFrame(tick);
    }
  };
  let seen = false;
  watchVisibility(el, {}, (visible) => {
    seen = visible;
    set(seen);
  });
  document.addEventListener("visibilitychange", () => set(seen));
}
