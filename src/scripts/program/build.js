// The rover on the high school program's page (Build.astro): scrolling takes it
// apart as a drawing and puts it together again. Its pictures and the places of
// its parts in each one come from rover-blender/story/. Once it's finished it
// can be turned: 36 pictures around it.
import { ANNOTATIONS } from "../../data/rover.js";
import { fit, light, smooth, still, whileSeen } from "../home/shots.js";
import { glide } from "../redesign/glide.js";
import { Pictures, draw } from "../redesign/pictures.js";
import { places, story, turntable } from "../rover-story-frames.js";
import { between, clamp01, pictureAt } from "../rover-story-math.js";

const [WIDTH, HEIGHT] = places.size;
const LAST = places.progress.length - 1;
const ROUND = places.turn.length;
export function startBuild() {
  const el = document.querySelector(".hs-build");
  if (still) return;
  const $ = (s) => el.querySelector(s);
  const pin = $(".pin");
  const canvas = $("canvas");
  const first = $(".first");
  const steps = [...el.querySelectorAll(".steps li")];
  const starts = steps.map((step) => Number(step.dataset.from));
  const tags = [...el.querySelectorAll("[data-part]")];
  const slots = [$(".slot.a"), $(".slot.b")];
  const ctx = canvas.getContext("2d");
  let shown = "";
  let turned = 0; // how far the visitor has turned it, in pictures
  let turn = null;
  let cur = 0;
  const redraw = () => {
    shown = "";
  };
  const film = new Pictures(story, { changed: redraw, skip: 2 });
  if (!light()) film.motionMap();
  el.classList.add("on");

  const top = () => parseFloat(getComputedStyle(pin).top) || 0;
  const goal = () =>
    clamp01(
      (top() - el.getBoundingClientRect().top) /
        Math.max(1, el.offsetHeight - pin.offsetHeight),
    );

  /**
   * The two places the rover has, from the page's own slots. On a phone they
   * begin under the words, however low the screen is: on the first one the rover
   * then rises from the bottom edge.
   */
  const room = () => {
    const under = (words, slot) => {
      const [x, y, w, h] = [
        slot.offsetLeft,
        slot.offsetTop,
        slot.offsetWidth,
        slot.offsetHeight,
      ];
      const beside = words.every((el) => el.offsetLeft + el.offsetWidth <= x);
      const top = Math.max(
        y,
        ...words.map((el) => el.offsetTop + el.offsetHeight + 12),
      );
      if (beside || top === y) return [x, y, w, h];
      return [x, top, w, Math.max(y + h - top, w * 0.62)];
    };
    return [under([first], slots[0]), under(steps, slots[1])];
  };
  let rooms = room();
  const measure = () => {
    rooms = room();
    redraw();
  };
  new ResizeObserver(measure).observe(pin);
  document.fonts.ready.then(measure);

  /** Where the picture stands: the rover fills its place, which moves over from the first screen's to the steps'. */
  const place = (p) => {
    const [x, y, w, h] = between(...rooms, smooth(0, starts[0], p));
    const scale = Math.min(
      w / places.fill[0] / WIDTH,
      h / places.fill[1] / HEIGHT,
    );
    return [
      x + (w - WIDTH * scale) / 2,
      y + (h - HEIGHT * scale) / 2,
      WIDTH * scale,
      HEIGHT * scale,
    ];
  };

  const words = (p) => {
    const gone = smooth(0.02, starts[0] - 0.02, p);
    first.style.opacity = String(1 - gone);
    first.style.visibility = gone < 1 ? "visible" : "hidden";
    first.inert = gone > 0.5;
    steps.forEach((step, i) => {
      const on = p >= starts[i] && p < (starts[i + 1] ?? 2);
      step.classList.toggle("on", on);
      step.inert = !on;
    });
  };

  /** A name on the empty ground, its line to the part as it moves. */
  const names = (p, at, [x, y, w, h]) => {
    const i = Math.min(LAST, Math.floor(at));
    const next = Math.min(LAST, i + 1);
    tags.forEach((tag, n) => {
      const { part, start, end, spot } = ANNOTATIONS[n];
      const a = smooth(start, start + 0.015, p) - smooth(end - 0.015, end, p);
      tag.style.opacity = a.toFixed(3);
      if (a <= 0) return;
      const wide = tag.offsetWidth;
      const high = tag.offsetHeight;
      const left = Math.min(
        pin.clientWidth - wide - 12,
        Math.max(
          12,
          x + (spot.left ?? spot.right) * w - (spot.right ? wide : 0),
        ),
      );
      const up = y + (spot.top ?? spot.bottom) * h - (spot.bottom ? high : 0);
      tag.style.transform = `translate(${left}px, ${up}px)`;
      const [px, py] = between(
        places.story[i].parts[part],
        places.story[next].parts[part],
        at - i,
      );
      const to = [x + px * w - left, y + py * h - up];
      const from = [
        Math.min(wide, Math.max(0, to[0])),
        Math.min(high, Math.max(0, to[1])),
      ];
      const line = tag.firstElementChild.style;
      line.left = `${from[0]}px`;
      line.top = `${from[1]}px`;
      line.width = `${Math.hypot(to[0] - from[0], to[1] - from[1])}px`;
      line.transform = `rotate(${Math.atan2(to[1] - from[1], to[0] - from[0])}rad)`;
    });
  };

  whileSeen(el, (dt) => {
    const to = goal();
    cur = glide(cur, to, dt, 7);
    if (Math.abs(cur - to) < 0.0004) cur = to;
    const big = fit(canvas, light() ? 1100 : 2200);
    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    const at = pictureAt(cur, places.progress);
    const box = place(cur);
    words(cur);
    names(cur, at, box);
    const done = cur > 0.945;
    el.classList.toggle("done", done);
    if (cur > 0.6 && !turn)
      turn = new Pictures(turntable, {
        changed: redraw,
        rank: () => (cur > 0.6 ? 1 : Infinity),
        skip: 2,
      });
    if (!done && turned) turned = 0;
    const pick =
      turn && turned
        ? turn.pick(((turned % ROUND) + ROUND) % ROUND)
        : film.pick(at, pictureAt(to, places.progress));
    if (!pick) return;
    const key = `${pick.key} ${turned} ${box.map(Math.round)}`;
    if (key === shown && !big) return;
    shown = key;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    draw(ctx, pick, { box: box.map((v) => v * ratio) });
    el.classList.add("drawn");
  });

  // Turning it, with the mouse, a finger or the arrow keys.
  let from = null;
  pin.addEventListener("pointerdown", (e) => {
    if (!el.classList.contains("done") || e.target.closest("a, button")) return;
    from = e.clientX;
    pin.setPointerCapture(e.pointerId);
  });
  pin.addEventListener("pointermove", (e) => {
    if (from === null) return;
    turned += (e.clientX - from) / 26;
    from = e.clientX;
  });
  for (const type of ["pointerup", "pointercancel"])
    pin.addEventListener(type, () => {
      from = null;
    });
  canvas.tabIndex = 0;
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || !el.classList.contains("done")) return;
    e.preventDefault();
    turned = Math.round(turned) + step;
  });
}
