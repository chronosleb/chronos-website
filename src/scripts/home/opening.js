import { draw, fit, light, shots, smooth, still, whileSeen } from "./shots.js";
import { glide } from "../redesign/glide.js";
import { makeEnding } from "./ending.js";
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
const FONT = '"Bricolage Grotesque", Arial, sans-serif',
  GAP = 0.012; // the space between letters, in ems
const clamp = (x) => Math.min(1, Math.max(0, x)),
  begin = (i) => PARTS[i]?.from ?? NAME;
export function startOpening() {
  const el = document.querySelector(".op-three"),
    $ = (s) => el.querySelector(s),
    stage = $(".stage"),
    cv = $(".pic"),
    ctx = cv.getContext("2d"),
    end = $(".end"),
    stay = $(".stay"),
    over = $(".over"),
    mark = $(".st"),
    bar = document.querySelector("header.bar"),
    T = [...el.querySelectorAll(".t")];
  const make = () => {
      const c = document.createElement("canvas");
      return [c, c.getContext("2d")];
    },
    [word, wx] = make(),
    [tone, tc] = make();
  let films = [],
    cur = 0,
    hero = 0.5,
    seen = 0,
    shown = "",
    boxes = [],
    ended = -1,
    since = 0;
  const phone = () => innerWidth < 761,
    now = () => {
      let i = LAST;
      while (i && cur < PARTS[i].from) i--;
      return i;
    };
  T.forEach((t, i) =>
    t.classList.toggle("lite", Boolean(PARTS[i]?.lite) || i > LAST),
  );
  shots(
    phone() ? "tall" : "wide",
    (s) => {
      const i = now();
      return s === PARTS[i].shot
        ? 0
        : s === PARTS[Math.min(LAST, i + 1)].shot
          ? 1
          : Infinity;
    },
    () => (shown = ""),
  ).then((f) => (films = f));
  document.fonts.load(`800 100px ${FONT}`, "STAY").then(() => {
    boxes = [];
    shown = "";
  });
  const font = (c, s) => {
    c.font = `800 ${s}px ${FONT}`;
    if ("letterSpacing" in c) c.letterSpacing = `${GAP * s}px`;
  };
  // Every line as wide as the screen allows. On a phone a word stands upright, reading up.
  const box = (i) => {
    if (boxes[i]) return boxes[i];
    const p = phone(),
      up = p && i > 0,
      w = up ? cv.height * 0.76 : cv.width,
      h = up ? cv.width : cv.height * (i ? 0.72 : 0.78),
      lines = p && !i ? ["BUILD", "IT", "HERE"] : PARTS[i].say;
    font(ctx, 100);
    const sizes = lines.map((l) => (w * 0.92 * 100) / ctx.measureText(l).width),
      gap = 0.026 * w;
    if (p && !i) sizes.fill(Math.min(...sizes));
    const high =
        sizes.reduce((a, s) => a + s * 0.72, 0) + (lines.length - 1) * gap,
      k = Math.min(1, (h * 0.96) / high);
    return (boxes[i] = {
      up,
      lines,
      sizes: sizes.map((s) => s * k),
      gap: gap * k,
      high: high * k,
    });
  };
  const middle = (b, h) => h * (b.up ? 0.42 : 0.43);
  // The letters in one colour; when `zoom` grows, they open up around the stem of STAY's T.
  const letters = (i, zoom, colour) => {
    const { width: w, height: h } = cv,
      b = box(i),
      c = wx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.textBaseline = "alphabetic";
    c.textAlign = "center";
    c.fillStyle = colour;
    c.translate(w / 2, middle(b, h));
    font(c, b.sizes[0]);
    if (zoom > 1) {
      const x =
          -c.measureText("STAY").width / 2 +
          (c.measureText("S").width + c.measureText("ST").width) / 2,
        y = b.high * 0.12;
      b.up
        ? c.translate(y * (1 - zoom), -x * (1 - zoom))
        : c.translate(x * (1 - zoom), y * (1 - zoom));
      c.scale(zoom, zoom);
    }
    if (b.up) c.rotate(-Math.PI / 2);
    let y = -b.high / 2;
    b.lines.forEach((l, k) => {
      const s = b.sizes[k];
      font(c, s);
      y += s * 0.72;
      c.fillText(l, (GAP * s) / 2, y);
      y += b.gap;
    });
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  const picture = (c, i, at) => {
    const f = films[PARTS[i].shot],
      pick = f?.pick(at * f.last, Math.min(1, at + 0.05) * f.last);
    if (pick) draw(c, pick, { cover: true });
    return pick;
  };
  // A tone over what's already painted, and only there.
  const tint = (c, [mode, colour], w, h) => {
    tone.width = w;
    tone.height = h;
    tc.globalCompositeOperation = "source-over";
    tc.drawImage(word, 0, 0);
    tc.globalCompositeOperation = mode;
    tc.fillStyle = colour;
    tc.fillRect(0, 0, w, h);
    tc.globalCompositeOperation = "destination-in";
    tc.drawImage(word, 0, 0);
    c.drawImage(tone, 0, 0);
  };
  // One part between two heights: its ground, its word, and the film risen to `level` in it.
  const paint = (i, at, level, zoom, y0, y1) => {
    const { width: w, height: h } = cv,
      p = PARTS[i],
      b = box(i),
      tall = b.up ? h * 0.8 : b.high,
      line = middle(b, h) - tall / 2 + tall * (1 - level);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, w, y1 - y0);
    ctx.clip();
    if (zoom > 200) picture(ctx, i, at);
    else {
      letters(i, zoom, p.ink);
      if (level > 0) {
        const c = wx;
        c.save();
        c.beginPath();
        c.rect(0, zoom > 1 ? 0 : line, w, h);
        c.clip();
        c.globalCompositeOperation = "source-atop";
        picture(c, i, at);
        const k = 1 - smooth(1.5, 30, zoom);
        if (k > 0) {
          c.globalAlpha = k;
          tint(c, p.tone, w, h);
        }
        c.restore();
      }
      ctx.fillStyle = p.ground;
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(word, 0, 0);
    }
    ctx.restore();
  };
  const dust = makeEnding(
    end,
    () => {
      const f = films[PARTS[LAST].shot];
      const pick = f?.pick(f.last);
      return [pick?.a, pick?.i === f?.last];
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
      word.width = cv.width;
      word.height = cv.height;
      boxes = [];
      shown = "";
    }
    seen += dt;
    if (!still) hero = (hero + dt / 5) % 1;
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
    // The word is read first (solid), then the film rises in it; the last one opens up until the film fills the screen.
    const level = i
        ? smooth(0.02, last ? 0.24 : 0.36, q)
        : still
          ? 1
          : smooth(0.9, 2.6, seen),
      z = last ? smooth(0.36, 0.78, q) : 0,
      zoom = z ? Math.pow(260, z) : 1,
      open = z > 0.84;
    const h = cv.height,
      y = Math.round(h * (1 - wipe)),
      key = [
        i,
        y,
        level.toFixed(3),
        zoom.toFixed(3),
        films.length,
        at(i).toFixed(3),
      ].join();
    if (key !== shown) {
      shown = key;
      paint(i, at(i), level, zoom, 0, y);
      if (y < h) paint(i + 1, at(i + 1), 0, 1, y, h);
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
