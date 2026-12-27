// The ten sessions (Sessions.astro): scrolling goes from one to the next, and
// the film of each plays once as it comes (24 pictures in one sheet, decoded
// only for the session that's on and the one after it).
import { FRAMES, atlasCache, phaseOf } from "../curriculum-rover-films.js";
import { still, whileSeen } from "../home/shots.js";
import { scrollToY } from "../redesign/scroll.js";

const SECONDS = 2.6;
const [WIDTH, HEIGHT, COLUMNS] = [800, 560, 4];

export function startSessions() {
  const el = document.querySelector(".hs-sessions");
  if (still) return;
  const pin = el.querySelector(".pin");
  const buttons = [...el.querySelectorAll("[data-i]")];
  const texts = [...el.querySelectorAll("article")];
  const poster = el.querySelector(".fr img");
  const canvas = el.querySelector(".fr canvas");
  const phase = el.querySelector(".ph");
  const ctx = canvas.getContext("2d");
  const phases = texts.map((t) => JSON.parse(t.dataset.phases));
  const sheets = atlasCache(() => {});
  const n = texts.length;
  let on = -1;
  let t = 0; // how far the film that's on has played, 0 to 1
  let key = "";
  el.classList.add("live");

  const top = () => parseFloat(getComputedStyle(pin).top) || 0;
  const span = () => Math.max(1, el.offsetHeight - pin.offsetHeight);
  const share = () => (top() - el.getBoundingClientRect().top) / span();

  const show = (i) => {
    on = i;
    t = 0;
    key = "";
    poster.src = texts[i].dataset.poster;
    el.classList.remove("plays");
    texts.forEach((text, k) => {
      text.classList.toggle("on", k === i);
      text.inert = k !== i;
    });
    buttons.forEach((b, k) => {
      if (k === i) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  };

  /** One picture of the sheet, the next one coming through it. */
  const paint = (sheet, at) => {
    const i = Math.min(FRAMES - 1, Math.floor(at));
    const draw = (k, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        sheet,
        (k % COLUMNS) * WIDTH,
        Math.floor(k / COLUMNS) * HEIGHT,
        WIDTH,
        HEIGHT,
        0,
        0,
        WIDTH,
        HEIGHT,
      );
    };
    draw(i, 1);
    if (at > i && i + 1 < FRAMES) draw(i + 1, at - i);
    ctx.globalAlpha = 1;
  };

  el.addEventListener("click", (e) => {
    const button = e.target.closest("[data-i]");
    if (button)
      scrollToY(
        scrollY +
          el.getBoundingClientRect().top -
          top() +
          ((Number(button.dataset.i) + 0.5) / n) * span(),
      );
  });

  whileSeen(el, (dt) => {
    const p = share();
    const i = Math.min(n - 1, Math.max(0, Math.floor(p * n)));
    if (i !== on) show(i);
    // It waits for the section to be there.
    if (p < -0.12) return;
    const sheet = sheets.get(texts[i].dataset.atlas);
    if (!sheet) return;
    t = Math.min(1, t + dt / SECONDS);
    const at = t * (FRAMES - 1);
    const now = at.toFixed(2);
    if (now === key) return;
    key = now;
    paint(sheet, at);
    phase.textContent = phases[i][phaseOf(Math.round(at))];
    el.classList.add("plays");
    if (t === 1 && i + 1 < n) sheets.get(texts[i + 1].dataset.atlas);
  });
}
