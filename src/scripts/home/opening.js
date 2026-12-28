import { draw, fit, light, shots, smooth, still, whileSeen } from "./shots.js";
import { glide } from "../redesign/glide.js";
import { makeEnding } from "./ending.js";
import { PHONE, block, outline, STILLS } from "./letters.js";
// Each part: its lines, the shot, the ground, the letters before the film is in them, the tone over the film (multiply keeps it dark, screen keeps it bright), white text on it? And where it begins, as a share of the scroll.
const PARTS = [
  {
    say: ["BUILD IT", "HERE"],
    shot: 3,
    ground: "#0b161d",
    ink: "#ffffff",
    tone: ["screen", "#7d8c94"],
    lite: 1,
    from: 0,
  },
  {
    say: ["LEAVE"],
    shot: 0,
    ground: "#c4d1d7",
    ink: "#0b161d",
    tone: ["multiply", "#9a8f98"],
    from: 0.14,
  },
  {
    say: ["BUY"],
    shot: 1,
    ground: "#243b49",
    ink: "#ffffff",
    tone: ["screen", "#7f8d95"],
    lite: 1,
    from: 0.33,
  },
  {
    say: ["STAY"],
    shot: 4,
    ground: "#ffffff",
    ink: "#9c3231",
    tone: ["multiply", "#8c847c"],
    from: 0.52,
  },
];
const LAST = PARTS.length - 1,
  NAME = 0.77; // from here the last shot turns into the name
const clamp = (x) => Math.min(1, Math.max(0, x)),
  begin = (i) => PARTS[i]?.from ?? NAME;
export function startOpening() {
  const el = document.querySelector(".op-three"),
    $ = (s) => el.querySelector(s),
    stage = $(".stage"),
    cv = $(".pic"),
    ctx = cv.getContext("2d"),
    letters = JSON.parse(cv.dataset.letters),
    end = $(".end"),
    stay = $(".stay"),
    over = $(".over"),
    mark = $(".st"),
    bar = document.querySelector("header.bar"),
    T = [...el.querySelectorAll(".t")];
  let films = [],
    cur = 0,
    // The first picture of the opening is the one the page asks for by itself.
    hero = STILLS[PARTS[0].shot][0] / 47,
    going = 0,
    seen = 0,
    shown = "",
    boxes = [],
    ended = -1,
    since = 0;
  const there = PARTS.map(() => 0); // how far each part's film has faded in
  const narrow = matchMedia(PHONE),
    phone = () => narrow.matches,
    now = () => {
      let i = LAST;
      while (i && cur < PARTS[i].from) i--;
      return i;
    };
  T.forEach((t, i) =>
    t.classList.toggle("lite", Boolean(PARTS[i]?.lite) || i > LAST),
  );
  // The film for the shape of the screen, and the other one once it's turned.
  const load = () => {
    const shape = phone() ? "tall" : "wide";
    shots(
      shape,
      (s) => {
        const ahead = PARTS.findIndex((p) => p.shot === s) - now();
        // The shot that isn't in the opening, one gone by, or one to come.
        if (!PARTS.some((p) => p.shot === s)) return Infinity;
        return ahead < 0 ? Infinity : ahead;
      },
      () => (shown = ""),
      STILLS,
      PARTS[0].shot,
    ).then((f) => {
      if (shape !== (phone() ? "tall" : "wide"))
        return f.forEach((set) => set.dispose());
      films.forEach((set) => set.dispose());
      films = f;
      shown = "";
    });
  };
  load();
  narrow.addEventListener("change", load);
  const box = (i) =>
    (boxes[i] ??= block(
      letters,
      PARTS[i].say,
      cv.width,
      cv.height,
      phone(),
      i,
    ));
  const picture = (i, at) => {
    const f = films[PARTS[i].shot];
    return f?.pick(at * f.last, Math.min(1, at + 0.05) * f.last);
  };
  // A part's ground with its word cut out of it, `zoom` times as large. Two are kept: the part on screen and the next one.
  const cuts = [0, 1].map(() => {
    const c = document.createElement("canvas");
    return { c, x: c.getContext("2d"), of: "" };
  });
  const cut = (i, zoom) => {
    const { width: w, height: h } = cv,
      { c, x, of } = cuts[i % 2],
      now = [i, zoom, w, h].join();
    if (of === now) return c;
    cuts[i % 2].of = now;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    x.globalCompositeOperation = "copy";
    x.fillStyle = PARTS[i].ground;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = "destination-out";
    x.fill(outline(box(i), zoom, w));
    return c;
  };
  // One part between two heights: its ground, its word, and the film risen to `level` in it.
  const paint = (i, pick, level, zoom, y0, y1) => {
    const { width: w, height: h } = cv,
      p = PARTS[i],
      b = box(i),
      tall = b.up ? h * 0.8 : b.high,
      line = zoom > 1 ? 0 : b.middle - tall / 2 + tall * (1 - level),
      film = pick && level > 0,
      whole = film && there[i] === 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, w, y1 - y0);
    ctx.clip();
    // First what shows through the word, then the ground around it. Once the word fills the screen, there's only the film, or the word's colour until it's here.
    if (!whole || line > 0) {
      ctx.fillStyle = p.ink;
      ctx.fillRect(0, 0, w, whole ? line : h);
    }
    if (film) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, line, w, h);
      ctx.clip();
      draw(ctx, pick, { cover: true, alpha: there[i] });
      // A tone over the film, so the word stays easy to read.
      const k = (1 - smooth(1.5, 30, zoom)) * there[i];
      if (k > 0) {
        ctx.globalAlpha = k;
        [ctx.globalCompositeOperation, ctx.fillStyle] = p.tone;
        ctx.fillRect(0, line, w, h - line);
      }
      ctx.restore();
    }
    if (zoom <= 200) ctx.drawImage(cut(i, zoom), 0, 0);
    ctx.restore();
  };
  const dust = makeEnding(
    end,
    () => {
      const f = films[PARTS[LAST].shot],
        i = f ? f.nearest(f.last) : -1;
      return [i < 0 ? null : f.bitmap(i), i === f?.last];
    },
    () => (ended = -1),
  );
  // The name, at the very end, is where the menu's "Our story" leads, as with today's film.
  const top = () => parseFloat(getComputedStyle(stage).top) || 0,
    place = () => {
      mark.style.top = `${el.offsetHeight - stage.offsetHeight + (bar?.offsetHeight ?? 0) - top()}px`;
    };
  place();
  new ResizeObserver(place).observe(el);
  whileSeen(el, (dt) => {
    if (fit(cv, light() ? 1000 : 1700)) {
      boxes = [];
      shown = "";
    }
    const goal = clamp(
      (top() - el.getBoundingClientRect().top) /
        Math.max(1, el.offsetHeight - stage.offsetHeight),
    );
    cur = still ? goal : glide(cur, goal, dt, goal === 1 ? 7 : 5);
    if (Math.abs(cur - goal) < 0.0002) cur = goal;
    const i = now(),
      last = i === LAST,
      q = clamp((cur - begin(i)) / (begin(i + 1) - begin(i))),
      wipe = last ? 0 : smooth(0.7, 1, q),
      at = (k) =>
        k
          ? clamp((cur - begin(k) + 0.05) / (begin(k + 1) - begin(k) + 0.03))
          : hero;
    // The first film plays by itself once the next few of its pictures are here, and waits for them if it has to.
    const first = films[PARTS[0].shot];
    if (!i && !still && first) {
      const near = [1, 2, 3].every((k) =>
        first.has((Math.floor(hero * first.last) + k) % first.files.length),
      );
      going += ((near ? 1 : 0) - going) * Math.min(1, dt * 5);
      hero = (hero + (going > 0.02 ? going * dt : 0) / 5) % 1;
    }
    const pick = picture(i, at(i));
    if (pick) seen += dt;
    // The word is read first (solid), then the film rises in it; the last one opens up until the film fills the screen.
    const level = i
        ? smooth(0.02, last ? 0.24 : 0.36, q)
        : still
          ? 1
          : smooth(0.9, 2.6, seen),
      z = last ? smooth(0.36, 0.78, q) : 0,
      zoom = z ? Math.pow(260, z) : 1,
      open = z > 0.84;
    // A film that comes when its word is already open fades in.
    there[i] = !pick ? 0 : level > 0 ? Math.min(1, there[i] + dt / 0.35) : 1;
    // The next one gets ready while this one plays.
    if (!last && q > 0.4) {
      const next = films[PARTS[i + 1].shot];
      next?.expect(at(i + 1) * next.last);
    }
    const h = cv.height,
      y = Math.round(h * (1 - wipe)),
      key = [
        i,
        y,
        level.toFixed(3),
        zoom.toFixed(3),
        level > 0 && pick?.key,
        there[i].toFixed(2),
      ].join();
    if (key !== shown) {
      // The page's own words have done their work: the film draws them now.
      if (!shown) stage.classList.add("drawn");
      shown = key;
      paint(i, pick, level, zoom, 0, y);
      if (y < h) paint(i + 1, null, 0, 1, y, h);
    }
    const o = clamp((cur - NAME) / (1 - NAME)),
      k = last ? (open ? LAST + 1 : i) : q > 0.86 ? i + 1 : i,
      hide = (!last && q > 0.72 && q < 0.94) || (z > 0.03 && !open) || o > 0.05;
    T.forEach((t, j) => t.classList.toggle("on", j === k && !hide));
    over.classList.toggle("on", cur > 0.02 && o < 0.02);
    over.classList.toggle(
      "lite",
      Boolean(PARTS[y < h * 0.06 && !last ? i + 1 : i].lite) || zoom > 6,
    );
    // The last shot turns to dots, then into the name.
    const e = smooth(0.02, 0.2, o),
      m = smooth(0.18, 0.72, o),
      te = smooth(0.72, 0.9, o);
    cv.style.opacity = String(1 - smooth(0.06, 0.22, o));
    end.style.opacity = String(e);
    end.classList.toggle("live", o > 0.85);
    stay.style.opacity = String(te);
    stay.style.transform = `translateY(${((1 - te) * 16).toFixed(1)}px)`;
    since += dt;
    if (o > 0 && (m !== ended || (!still && since > 0.04))) {
      dust(m, still || ended < 0 ? 0 : since);
      ended = m;
      since = 0;
    }
    if (o <= 0) ended = -1;
  });
}
