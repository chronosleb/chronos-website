// 10 So far (src/components/redesign/Clock.astro): the clock started at
// twelve when chronosleb.com went live, and its hands and the count beside it
// have run since, every second; the sixty ticks fill with red, and the mark
// turns a quarter, as the section scrolls by. With reduced motion every tick
// is filled and the mark stays still.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function startClock() {
  const section = document.getElementById("time");
  if (!section) return;
  const ticks = [...section.querySelectorAll(".tick")];
  const hand = (name) => section.querySelector(`.hand.${name}`);
  const [h, m, s] = ["h", "m", "s"].map(hand);
  const mark = section.querySelector(".dial-mark");
  const now = section.querySelector(".clock-now");
  const time = section.querySelector(".clock-time");
  const units = [...time.children];
  const since = Number(section.dataset.since);
  const tick = () => {
    // Never below zero, for a visitor whose own clock is set wrong.
    const t = Math.max(0, Math.floor((Date.now() - since) / 1000));
    const dd = Math.floor(t / 86400);
    const hh = Math.floor(t / 3600) % 24;
    const mm = Math.floor(t / 60) % 60;
    const ss = t % 60;
    s.setAttribute("transform", `rotate(${ss * 6})`);
    m.setAttribute("transform", `rotate(${mm * 6 + ss * 0.1})`);
    h.setAttribute("transform", `rotate(${(hh % 12) * 30 + mm * 0.5})`);
    time.dateTime = `P${dd}DT${hh}H${mm}M`;
    [dd, hh, mm].forEach((n, i) => {
      const [number, name] = units[i].children;
      number.textContent = String(n).padStart(i && 2, "0");
      name.textContent = units[i].dataset.unit + (n === 1 ? "" : "s");
    });
  };
  tick();
  now.hidden = false;
  setInterval(tick, 1000);

  let queued = 0;
  const fill = () => {
    queued = 0;
    const r = section.getBoundingClientRect();
    const p = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (innerHeight - r.top) / (r.height * 0.9)));
    const lit = Math.round(p * ticks.length);
    ticks.forEach((t, i) => t.classList.toggle("lit", i < lit));
    if (!reduced.matches) mark.style.transform = `rotate(${p * 90}deg)`;
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) queued = requestAnimationFrame(fill);
    },
    { passive: true },
  );
  addEventListener("resize", fill);
  fill();
}
