import { nearby, show, Stage } from "./machines.js";
import { fit, smooth, still, whileSeen } from "./shots.js";
import { glide } from "../redesign/glide.js";
import { scrollToY } from "../redesign/scroll.js";
import { watchVisibility } from "../visibility.js";
// Product incubation: the drawing stands there first, then the real thing rises through it, and then it moves.
class Idea extends Stage {
  constructor(canvas, name, rank, max, after, src) {
    super(canvas, name, rank, max, after);
    this.ink = new Image();
    this.ink.onload = () => {
      this.key = "";
      this.ready?.();
    };
    this.src = src;
  }
  /** Fetch the drawing: not before the page comes near it. */
  prepare() {
    if (!this.ink.src) this.ink.src = this.src;
  }
  draw(q) {
    const c = this.canvas,
      big = fit(c, this.max),
      { width: w, height: h } = c,
      up = smooth(0.2, 0.56, q),
      t = 10 / 31 + (21 / 31) * smooth(0.5, 1, q),
      key = [up.toFixed(3), t.toFixed(3), w].join();
    if (key === this.key && !big) return;
    const x = this.ctx,
      k = Math.min(w / 1200, h / 840),
      box = [(w - 1200 * k) / 2, (h - 840 * k) / 2, 1200 * k, 840 * k],
      line = box[1] + box[3] * (1 - up);
    x.clearRect(0, 0, w, h);
    let ok = true;
    if (up > 0) {
      x.save();
      x.beginPath();
      x.rect(0, line, w, h);
      x.clip();
      ok = Boolean(
        this.pictures && show(x, this.pictures, t, t, { clear: false, box }),
      );
      x.restore();
    } else this.pictures?.expect(10);
    if (up < 1 && this.ink.complete && this.ink.naturalWidth) {
      x.save();
      x.beginPath();
      x.rect(0, 0, w, line);
      x.clip();
      x.drawImage(this.ink, ...box);
      x.restore();
      if (up > 0.02) {
        x.fillStyle = "#fff";
        x.fillRect(
          box[0] + box[2] * 0.26,
          line - h * 0.003,
          box[2] * 0.48,
          h * 0.006,
        );
      }
    }
    if (ok) this.key = key;
  }
}
/** The opening's picture comes first: the lab's wait until it's here, or won't come, or somebody is at the lab already. */
const turn = (lab) =>
  new Promise((go) => {
    const print = document.querySelector("#opening .print");
    if (!print || print.complete) return go();
    for (const end of ["load", "error"])
      print.addEventListener(end, go, { once: true });
    // It stands right under the first screen: touching its edge isn't being there.
    const there = { rootMargin: "0px 0px -8px" };
    const seen = watchVisibility(lab, there, (visible) => {
      if (!visible) return;
      seen.disconnect();
      go();
    });
  });
export function startLab() {
  const el = document.querySelector(".rn-sc"),
    pin = el.querySelector(".pin"),
    P = [...el.querySelectorAll(".pane")],
    after = turn(el),
    near = nearby(el, "100%", () => after.then(() => S.at(-1).prepare?.())),
    n = P.length,
    // On a phone, the line over a part's own name fills as it goes by.
    names = P.map((p) => p.querySelector("li.on button"));
  let cur = 0;
  const S = P.map((p, i) => {
    const a = [
      p.querySelector("canvas"),
      p.dataset.m,
      // One gone by, one to come, or all of them while the lab is still far off.
      () => {
        const ahead = i - Math.floor(cur);
        return ahead < 0 ? Infinity : near() ? ahead : 4 + i;
      },
      1500,
      after,
    ];
    return p.dataset.d ? new Idea(...a, p.dataset.d) : new Stage(...a);
  });
  if (still) {
    const all = () => S.forEach((s) => s.draw(0.7));
    S.forEach((s) => (s.ready = () => s.draw(0.7)));
    new ResizeObserver(all).observe(el);
    return;
  }
  const top = () => parseFloat(getComputedStyle(pin).top) || 0,
    span = () => Math.max(1, el.offsetHeight - pin.offsetHeight),
    at = () =>
      Math.min(
        1,
        Math.max(0, (top() - el.getBoundingClientRect().top) / span()),
      ) * n;
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (b)
      scrollToY(
        scrollY +
          el.getBoundingClientRect().top -
          top() +
          ((+b.dataset.i + (+b.dataset.i ? 0.34 : 0)) / n) * span(),
      );
  });
  whileSeen(el, (dt) => {
    const goal = Math.min(n - 0.001, at());
    cur = glide(cur, goal, dt, 6 + Math.min(20, Math.abs(goal - cur) * 5));
    if (Math.abs(cur - goal) < 0.0004) cur = goal;
    // A machine works through its part of the scroll; then the next colour slides up over it, and the word changes as the edge passes.
    const i = Math.min(n - 1, Math.floor(cur)),
      q = cur - i,
      wipe = i < n - 1 ? smooth(0.74, 1, q) : 0,
      work = (k) => smooth(k ? -0.2 : 0, 0.72, cur - k);
    // The next machine gets ready while this one works.
    if (q > 0.35) S[i + 1]?.pictures?.expect(S[i + 1] instanceof Idea ? 10 : 2);
    P.forEach((p, k) => {
      const see = k === i || (k === i + 1 && wipe > 0);
      p.classList.toggle("see", see);
      // Only what changes, and only where it shows: this runs on every screen frame, and each new value makes the browser style all that's inside again.
      const off = !(k === i ? wipe < 0.5 : see && wipe >= 0.5);
      if (p.inert !== off) p.inert = off;
      if (see) names[k].style.setProperty("--q", q.toFixed(3));
      if (see)
        p.style.clipPath =
          k === i ? "" : `inset(${((1 - wipe) * 100).toFixed(2)}% 0 0 0)`;
      if (see)
        S[k] instanceof Idea
          ? S[k].draw(cur - k)
          : S[k].draw(work(k), Math.min(1, work(k) + 0.04));
    });
  });
}
