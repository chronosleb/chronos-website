// The five steps from a need to a company (Path.astro): scrolling goes from one
// to the next, and each step's machine works while it's on.
import { fit, light, smooth, still, whileSeen } from "../home/shots.js";
import { glide } from "../redesign/glide.js";
import { Pictures, draw } from "../redesign/pictures.js";

/** The first screen takes this much of the way; the steps share the rest. */
const FIRST = 0.08;

export function startPath() {
  const el = document.querySelector(".p-path");
  if (still) return;
  const pin = el.querySelector(".pin");
  const canvas = el.querySelector("canvas");
  const first = el.querySelector(".first");
  const steps = [...el.querySelectorAll(".steps li")];
  const dots = [...el.querySelectorAll(".dots li")];
  const ctx = canvas.getContext("2d");
  const n = steps.length;
  const phone = matchMedia("(max-width: 900px)"); // page.css
  let under = 0; // how far the machine has to stand lower on the first screen
  let sets = [];
  let shown = "";
  let cur = 0;
  el.classList.add("live");

  const at = (p) =>
    Math.min(n - 0.001, Math.max(0, ((p - FIRST) / (1 - FIRST)) * n));
  import("../exhibit-frames.js").then(({ films }) => {
    sets = steps.map(
      (step, i) =>
        new Pictures(films[step.dataset.kind], {
          rank: () => Math.abs(i - Math.floor(at(cur))),
          changed: () => {
            shown = "";
          },
          skip: 2,
        }),
    );
  });

  const top = () => parseFloat(getComputedStyle(pin).top) || 0;
  const goal = () =>
    Math.min(
      1,
      Math.max(
        0,
        (top() - el.getBoundingClientRect().top) /
          Math.max(1, el.offsetHeight - pin.offsetHeight),
      ),
    );

  // On a phone the first screen's words may reach into the machine's place: it
  // then rises from the bottom edge as one scrolls.
  const measure = () => {
    const words = first.offsetTop + first.offsetHeight + 12;
    under = phone.matches ? Math.max(0, words - canvas.offsetTop) : 0;
  };
  new ResizeObserver(measure).observe(pin);
  document.fonts.ready.then(measure);

  whileSeen(el, (dt) => {
    const to = goal();
    cur = glide(cur, to, dt, 7);
    if (Math.abs(cur - to) < 0.0004) cur = to;
    const gone = smooth(0.01, FIRST - 0.015, cur);
    first.style.opacity = String(1 - gone);
    first.style.visibility = gone < 1 ? "visible" : "hidden";
    first.inert = gone > 0.5;
    const s = at(cur);
    const i = Math.floor(s);
    const q = s - i;
    const on = cur >= FIRST - 0.01;
    steps.forEach((step, k) => {
      step.classList.toggle("on", on && k === i);
      step.inert = !(on && k === i);
    });
    el.classList.toggle("go-on", on);
    dots.forEach((dot, k) => {
      dot.style.setProperty(
        "--p",
        String(k < i ? 1 : k === i ? (on ? q : 0) : 0),
      );
    });
    // One machine leaves as the next one comes.
    const fade =
      (i ? smooth(0, 0.1, q) : 1) * (i < n - 1 ? 1 - smooth(0.9, 1, q) : 1);
    canvas.style.opacity = fade.toFixed(3);
    canvas.style.transform = under
      ? `translateY(${(under * (1 - gone)).toFixed(1)}px)`
      : "";
    const big = fit(canvas, light() ? 900 : 1500);
    const set = sets[i];
    const t = i || on ? 0.06 + 0.9 * smooth(0, 0.92, q) : 0.06;
    const pick = set?.pick(t * set.last);
    if (!pick) return;
    const key = `${i} ${pick.key}`;
    if (key === shown && !big) return;
    shown = key;
    const { width: w, height: h } = canvas;
    const k = Math.min(w / 1200, h / 840);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, pick, {
      box: [(w - 1200 * k) / 2, (h - 840 * k) / 2, 1200 * k, 840 * k],
    });
  });
}
