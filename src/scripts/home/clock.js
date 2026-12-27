// The homepage's clock: the time since the launch in days, hours and minutes, the
// hands that show it, and the ticks that fill as the section scrolls by.
import { still } from "./shots.js";

/** The time since the launch; never below zero, for a visitor whose own clock is wrong. */
const passed = (since) => {
  const t = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return {
    t,
    d: Math.floor(t / 86400),
    h: Math.floor(t / 3600) % 24,
    m: Math.floor(t / 60) % 60,
    s: t % 60,
  };
};
/** Writes days, hours and minutes into the section, now and every second, and calls `each` with them. */
function run(el, each) {
  const since = Number(el.dataset.since),
    U = [...el.querySelectorAll("[data-u]")];
  const tick = () => {
    const p = passed(since);
    U.forEach((u, i) => {
      const n = [p.d, p.h, p.m][i];
      u.firstElementChild.textContent = String(n).padStart(i && 2, "0");
      u.lastElementChild.textContent = u.dataset.u + (n === 1 ? "" : "s");
    });
    const time = el.querySelector("time");
    if (time) time.dateTime = `P${p.d}DT${p.h}H${p.m}M`;
    each?.(p);
  };
  tick();
  setInterval(tick, 1000);
}

export function startClock() {
  const el = document.querySelector(".ti-dl"),
    g = (c) => el.querySelector(c),
    T = [...el.querySelectorAll(".tk")],
    mark = g("img"),
    turn = (e, a) => e.setAttribute("transform", `rotate(${a})`);
  run(el, ({ h, m, s }) => {
    turn(g(".sc2"), s * 6);
    turn(g(".mn"), m * 6 + s * 0.1);
    turn(g(".hr"), (h % 12) * 30 + m * 0.5);
  });
  let id = 0;
  const fill = () => {
    id = 0;
    const r = el.getBoundingClientRect(),
      p = still
        ? 1
        : Math.min(1, Math.max(0, (innerHeight - r.top) / (r.height * 0.95)));
    T.forEach((t, i) => t.classList.toggle("on", i < Math.round(p * 60)));
    if (!still) mark.style.transform = `rotate(${p * 90}deg)`;
  };
  addEventListener(
    "scroll",
    () => {
      id ||= requestAnimationFrame(fill);
    },
    { passive: true },
  );
  addEventListener("resize", fill);
  fill();
}
