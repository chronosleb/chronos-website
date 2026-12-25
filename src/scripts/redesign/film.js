// The landing and the film (src/components/redesign/Film.astro). Scrolling
// plays the film: the landing first, then the five chapters, then the
// ending, where the last shot breaks down into dither dots of itself (4 x 4
// ordered dither) and the dots flow into a giant CHRONOS wordmark. The name
// keeps flowing while it's on screen, and the pointer stirs the dots near it.
//
// Smoothness: the film doesn't jump to where the scroll is; a playhead eases
// towards it on every screen frame, so a mouse wheel's steps become one
// continuous motion, and when the scrolling stops the film plays on a moment,
// slower and slower (glide.js). The pictures, and the motion drawn between
// them, are pictures.js; a slow device gets its light way: a smaller canvas,
// every second picture while it plays fast, and a still landing.
//
// With reduced motion or a metered connection the film doesn't play: the
// page shows the landing, the chapters with their stills and the name in
// still dots (CSS).

import { GLIDE, GLIDE_LIGHT, SETTLE, glide, onFrame } from "./glide.js";
import { scrollToY } from "./scroll.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const HOLD = 0.06; // the share of the scroll that keeps the landing
const OUT = 0.17; // the share that turns the last shot into the name
const END = 1 - OUT;
const HERO_SHOT = 3; // the landing plays the production scene on a loop
// The playhead glides after the scroll (GLIDE), faster the further behind it
// is, so a jump of several chapters doesn't drag; and at the film's two ends,
// where the page moves on, faster still.
const HURRY = 6;
const AT_ENDS = 9;
// The landing's loop, blended between frames. The production shot ends where
// it starts (chronos-journey-blender/film/shots/production.py), so it runs
// on, always forwards.
const HERO_FPS = 11;
const FLOW_MS = 40; // the name's dots move about 25 times a second
const HERO_MS = 33; // the landing redraws about 30 times a second at rest

export function startFilm() {
  const film = document.querySelector(".film");
  if (!film) return;
  if (reduced.matches || navigator.connection?.saveData) {
    film.dataset.filmReady = "still";
    return;
  }
  play(film);
}

function play(film) {
  const stage = film.querySelector(".stage");
  const canvas = film.querySelector(".film-canvas");
  const ctx = canvas.getContext("2d");
  const hero = film.querySelector(".hero-copy");
  const poster = film.querySelector(".poster img");
  const shade = film.querySelector(".shade");
  const ending = film.querySelector(".ending-dots");
  const endText = film.querySelector(".ending-text");
  const chapters = [...film.querySelectorAll(".chap")];
  const rail = film.querySelector(".rail");
  const railButtons = [...rail.querySelectorAll("button")];
  const skip = film.querySelector(".skipfilm");
  const mark = document.getElementById("story");
  const bar = document.querySelector(".bar");
  const shots = chapters.length;
  const seg = (END - HOLD) / shots;

  film.classList.add("is-live");

  // ---- The frames: wide or tall to suit the screen, the chapter on screen
  // and its neighbours first; the landing's comes first of all.
  const shape = () => (innerWidth / innerHeight < 0.9 ? "tall" : "wide");
  const sources = {
    wide: () => import("../journey-frames-wide.js"),
    tall: () => import("../journey-frames-tall.js"),
  };
  let aspect = shape();
  // Until the visitor does something (scrolls, touches, moves the mouse,
  // presses a key), the landing is a still frame and only the frames it
  // and the first chapter need are fetched: the page loads light and quiet,
  // and the loop and the rest of the film start the moment they're wanted.
  let engaged = false;
  let player = null; // pictures.js, once it's here
  let films = []; // each shot's Pictures
  let drawn = false;
  let shown = ""; // what's on the canvas
  let lite = false;
  const rank = (shot) => {
    if (!engaged) return shot === HERO_SHOT ? 0 : shot === 0 ? 1 : Infinity;
    if (shot === HERO_SHOT && current < HOLD) return -1;
    const here = Math.floor((current - HOLD) / seg);
    return Math.abs(shot - Math.min(shots - 1, Math.max(0, here)));
  };
  let loads = 0;
  const load = (which) => {
    const latest = ++loads; // the screen may turn again before this one's here
    return Promise.all([sources[which](), import("./pictures.js")]).then(
      ([{ default: f }, module]) => {
        if (latest !== loads) return;
        player = module;
        films = f.frames.map(
          (frames, shot) =>
            new player.Pictures(
              { frames, motion: f.motion[shot] },
              { rank: () => rank(shot), changed: renew, skip: 2 },
            ),
        );
        renew();
      },
    );
  };
  // Something new to draw: a picture is ready, or the light way began.
  const renew = () => {
    if (player && lite !== player.light()) {
      lite = player.light();
      measure();
    }
    painted = -1;
    wake();
  };
  const last = (shot) => films[shot]?.last ?? 0;
  // The pictures on the canvas, bottom first: [pick, alpha]. A point in a
  // shot, `at`, and where it's going, are 0 to 1.
  let layers = [];
  const layer = (shot, at, { to = at, alpha = 1 } = {}) => {
    const n = last(shot);
    const pick = films[shot]?.pick(at * n, to * n);
    if (pick) layers.push([pick, alpha, `${shot} ${pick.key} ${alpha}`]);
    return Boolean(pick);
  };
  const paint = () => {
    const key = layers.map((l) => l[2]).join();
    if (!key || key === shown) return;
    shown = key;
    for (const [pick, alpha] of layers)
      player.draw(ctx, pick, { cover: true, alpha });
  };
  // Until there's a picture, the landing's still.
  const paintPoster = () => {
    if (shown || !poster.complete || !poster.naturalWidth) return;
    const { naturalWidth: iw, naturalHeight: ih } = poster;
    const { width: w, height: h } = canvas;
    const s = Math.max(w / iw, h / ih);
    ctx.drawImage(poster, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
    shown = "poster";
  };

  // ---- Where the film is. Measured on resize, not on every frame.
  let stickTop = 0;
  let span = 1;
  let filmTop = 0;
  const measure = () => {
    stickTop = parseFloat(getComputedStyle(stage).top) || 0;
    span = Math.max(1, film.offsetHeight - stage.offsetHeight);
    filmTop = film.getBoundingClientRect().top + scrollY;
    // "Our story" lands on the name, at the end of the film.
    mark.style.top = `${span + (bar?.offsetHeight ?? 0) - stickTop}px`;
    const ratio = Math.min(
      devicePixelRatio || 1,
      2,
      ((aspect === "tall" ? 760 : 1700) * (lite ? 0.55 : 1)) /
        Math.max(1, canvas.clientWidth),
    );
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    shown = "";
  };
  const scrollProgress = () =>
    Math.min(1, Math.max(0, (scrollY - filmTop + stickTop) / span));
  const onScreen = () => {
    const top = filmTop - scrollY;
    return top < innerHeight && top + film.offsetHeight > 0;
  };
  // Where the film comes to rest near `p`: in a chapter, on a whole frame.
  const settled = (p) => {
    const q = (p - HOLD) / seg;
    const i = Math.floor(q);
    if (i < 0 || i >= shots) return p;
    return HOLD + (i + onFrame(q - i, last(i))) * seg;
  };
  const goTo = (p) => scrollToY(filmTop - stickTop + p * span);

  // ---- The ending's dither: the dots' grid, the wordmark as a mask on it,
  // and the last shot read once as light and dark at the same resolution.
  const dctx = ending.getContext("2d");
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
    (v) => (v + 0.5) / 16,
  );
  const art = new Image();
  art.src = ending.dataset.mark;
  let dots = null;
  let flowT = 0;
  let px = -999;
  let py = -999;
  const grid = () => {
    // Finer dots on a phone, so the name stays legible.
    const cell = ending.clientWidth < 700 ? 3 : 6;
    const w = Math.max(1, Math.ceil(ending.clientWidth / cell));
    const h = Math.max(1, Math.ceil(ending.clientHeight / cell));
    if (dots && dots.w === w && dots.h === h) return dots;
    ending.width = w;
    ending.height = h;
    const m = document.createElement("canvas");
    m.width = w;
    m.height = h;
    const mc = m.getContext("2d");
    const ratio = 1919 / 512;
    const mw = Math.min(w * (w < 200 ? 0.92 : 0.86), h * 0.6 * ratio);
    const mh = mw / ratio;
    if (art.complete && art.naturalWidth)
      mc.drawImage(art, (w - mw) / 2, (h - mh) / 2 - h * 0.06, mw, mh);
    dots = {
      w,
      h,
      img: dctx.createImageData(w, h),
      mask: mc.getImageData(0, 0, w, h).data,
      light: null,
    };
    return dots;
  };
  // The last shot as light and dark, once it's decoded.
  const lightOf = (g) => {
    if (g.light) return g.light;
    const shot = films[shots - 1];
    const img = shot?.pick(shot.last)?.a;
    if (!img) return null;
    const c = document.createElement("canvas");
    c.width = g.w;
    c.height = g.h;
    const cc = c.getContext("2d", { willReadFrequently: true });
    const s = Math.max(g.w / img.width, g.h / img.height);
    const [iw, ih] = [img.width * s, img.height * s];
    cc.drawImage(img, (g.w - iw) / 2, (g.h - ih) / 2, iw, ih);
    const d = cc.getImageData(0, 0, g.w, g.h).data;
    g.light = new Float32Array(g.w * g.h);
    for (let i = 0; i < g.light.length; i++)
      g.light[i] =
        (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
    return g.light;
  };
  art.onload = () => {
    dots = null;
    wake();
  };
  const drawEnding = (m) => {
    const g = grid();
    const { w, h, img, mask } = g;
    const light = m < 1 ? lightOf(g) : null;
    const d = img.data;
    const t = flowT;
    const reach = w / 11;
    for (let y = 0; y < h; y++) {
      const ny = y / h;
      const wy1 = Math.sin(ny * 3.2 + t * 0.7) * 1.8;
      for (let x = 0; x < w; x++) {
        const k = y * w + x;
        const i = k * 4;
        const nx = x / w;
        const inside = mask[i + 3] > 100;
        const warp = wy1 + Math.sin(nx * 2.6 - t * 0.5 + ny * 1.7) * 1.4;
        const flow =
          (Math.sin((nx * 1.6 + ny * 2.4) * 4 + warp + t * 0.3) + 1) / 2;
        const near =
          px < 0 ? 0 : Math.max(0, 1 - Math.hypot(x - px, y - py) / reach);
        const goal = inside ? 0.45 + flow * 0.5 + near * 0.45 : flow ** 4 * 0.2;
        const v = (light ? light[k] : 0) * (1 - m) + goal * m;
        const lit = v > BAYER[((y & 3) << 2) | (x & 3)];
        const r = inside ? (near > 0.25 ? 240 : 224) : 60;
        const gr = inside ? (near > 0.25 ? 196 : 133) : 130;
        const b = inside ? (near > 0.25 ? 188 : 124) : 162;
        d[i] = 238 + (r - 238) * m;
        d[i + 1] = 228 + (gr - 228) * m;
        d[i + 2] = 214 + (b - 214) * m;
        d[i + 3] = lit ? (inside ? 255 : 255 - 105 * m) : 0;
      }
    }
    dctx.putImageData(img, 0, 0);
  };
  ending.addEventListener("pointermove", (ev) => {
    const r = ending.getBoundingClientRect();
    const g = grid();
    px = ((ev.clientX - r.left) / r.width) * g.w;
    py = ((ev.clientY - r.top) / r.height) * g.h;
  });
  ending.addEventListener("pointerleave", () => {
    px = py = -999;
  });

  // ---- One loop: the playhead eases towards the scroll; the landing loops
  // while it's on screen; the name flows at the end. It sleeps when nothing
  // moves, and scrolling, resizing or a new frame wakes it.
  let current = 0;
  let target = 0;
  let moved = 0; // when the scroll last moved the film
  let heroPos = 24; // the poster's frame, so the loop starts from it
  let lastTime = 0;
  let lastFlow = 0;
  let lastHero = 0;
  let frame = 0;
  let painted = -1;

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    frame = 0;
    const took = lastTime ? (time - lastTime) / 1000 : 0;
    if (took) player?.pace(took);
    const dt = took ? Math.min(0.065, took) : 0.016;
    lastTime = time;
    const scrolled = scrollProgress();
    if (scrolled !== target) moved = time;
    target = scrolled;
    const resting = time - moved > SETTLE;
    const goal = resting ? settled(target) : target;
    const visible = onScreen() && !document.hidden;
    const ends = target === 0 || target === 1;
    const rate =
      (lite ? GLIDE_LIGHT : GLIDE) * (1 + HURRY * Math.abs(goal - current));
    // Off screen, there's nothing to ease: be where the scroll is.
    current = visible ? glide(current, goal, dt, ends ? AT_ENDS : rate) : goal;
    if (Math.abs(current - goal) < 0.0001) current = goal;
    const moving = current !== goal || (visible && !resting);
    const landing = engaged && visible && !lite && current < HOLD * 0.25;
    if (landing) {
      const n = last(HERO_SHOT);
      if (n) heroPos = (heroPos + HERO_FPS * dt) % n;
    }
    const flowing = visible && current > END + OUT * 0.7;
    let flowTick = false;
    if (flowing && time - lastFlow > FLOW_MS) {
      if (lastFlow) flowT += ((time - lastFlow) / 1000) * 0.35;
      lastFlow = time;
      flowTick = true;
    }
    if (!flowing) lastFlow = 0;
    const heroTick = landing && time - lastHero > HERO_MS;
    if (heroTick) lastHero = time;
    if (visible && (moving || heroTick || flowTick || painted !== current))
      render(current, goal, moving, flowTick);
    // The next shot over is ready before the film gets to it.
    if (visible && moving && engaged) {
      const q = (current - HOLD) / seg;
      const shot = Math.floor(q);
      if (q - shot > 0.7 && shot + 1 < shots) films[shot + 1]?.pick(0);
      if (q - shot < 0.3 && shot > 0) films[shot - 1]?.pick(last(shot - 1));
    }
    if (visible && (moving || landing || flowing)) wake();
    else lastTime = 0;
  }

  function render(p, goal, moving, flowTick) {
    painted = p;
    layers = [];
    if (p < HOLD) {
      const n = last(HERO_SHOT);
      const at = n ? heroPos / n : 0;
      layer(HERO_SHOT, at, { to: n ? Math.min(1, at + 3 / n) : 0 });
      const alpha = smooth(HOLD * 0.3, HOLD, p).toFixed(2);
      if (alpha > 0 && layers.length) layer(0, 0, { alpha });
      if (!layers.length) paintPoster();
      hero.style.opacity = String(1 - smooth(0, HOLD * 0.7, p));
      hero.style.transform = `translateY(${(-p / HOLD) * 60}px)`;
      hero.style.visibility = "";
    } else {
      hero.style.opacity = "0";
      hero.style.visibility = "hidden";
      const q = Math.min((p - HOLD) / seg, shots - 1e-6);
      const i = Math.floor(q);
      const local = q - i;
      const to = Math.min(1, Math.max(0, (goal - HOLD) / seg - i));
      const ok = layer(i, local, { to });
      if (ok && i < shots - 1 && local > 0.88)
        layer(i + 1, 0, { alpha: ((local - 0.88) / 0.12).toFixed(2) });
    }
    paint();
    if (shown && !drawn) {
      drawn = true;
      film.dataset.filmReady = "true";
    }

    const o = Math.max(0, (p - END) / OUT); // 0 → 1 through the ending
    chapters.forEach((c, i) => {
      const local = (p - HOLD - i * seg) / seg;
      let a = local < 0 ? 0 : smooth(0, 0.14, local);
      a =
        i === shots - 1
          ? Math.min(a, 1 - smooth(0, 0.1, o))
          : local > 1.001
            ? 0
            : Math.min(a, 1 - smooth(0.82, 0.97, local));
      c.style.opacity = a.toFixed(3);
      c.style.transform = `translateY(${((1 - a) * 24).toFixed(1)}px)`;
      c.style.visibility = a > 0 ? "visible" : "hidden";
    });

    // The ending: the last shot turns to dither dots, then into the name.
    const e = smooth(0.02, 0.2, o);
    const m = smooth(0.18, 0.72, o);
    canvas.style.opacity = String(1 - smooth(0.06, 0.22, o));
    shade.style.opacity = String(1 - e);
    ending.style.opacity = String(e);
    // On a phone the film is a screen set into the page; it opens to the
    // whole screen for the name (redesign.css). A desktop doesn't use it.
    stage.style.setProperty("--end", e.toFixed(3));
    const te = smooth(0.72, 0.9, o);
    endText.style.opacity = String(te);
    endText.style.transform = `translateY(${((1 - te) * 16).toFixed(1)}px)`;
    if (o > 0 && (moving || flowTick || m < 1)) drawEnding(m);
    ending.classList.toggle("live", o > 0.85);

    const railOn = p > HOLD * 0.6;
    rail.style.opacity = railOn ? String(1 - e) : "0";
    rail.style.visibility = railOn && e < 1 ? "" : "hidden";
    const skipOn = railOn && o === 0;
    skip.style.opacity = skipOn ? "0.9" : "0";
    skip.style.visibility = skipOn ? "" : "hidden";
    railButtons.forEach((b, i) => {
      const local = Math.min(1, Math.max(0, (p - HOLD - i * seg) / seg));
      b.querySelector("b").style.transform = `scaleX(${local.toFixed(4)})`;
      const on = p >= HOLD + i * seg && p < HOLD + (i + 1) * seg;
      if (on) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
    });
  }

  railButtons.forEach((b) => {
    b.addEventListener("click", () =>
      goTo(HOLD + (Number(b.dataset.i) + 0.08) * seg),
    );
  });
  film.querySelector(".cue").addEventListener("click", (e) => {
    e.preventDefault();
    goTo(HOLD + 0.08 * seg);
  });
  const engage = () => {
    if (engaged) return;
    engaged = true;
    ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"].forEach(
      (type) => removeEventListener(type, engage),
    );
    wake();
  };
  ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"].forEach(
    (type) => addEventListener(type, engage, { passive: true }),
  );
  addEventListener(
    "scroll",
    () => {
      if (scrollY > 2) engage();
      wake();
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    if (shape() !== aspect) {
      aspect = shape();
      films.forEach((f) => f.dispose());
      films = [];
      load(aspect);
    }
    measure();
    dots = null;
    painted = -1;
    wake();
  });
  document.addEventListener("visibilitychange", wake);
  // The page can grow after load (fonts, pictures): measure again then.
  new ResizeObserver(() => {
    measure();
    painted = -1;
    wake();
  }).observe(document.body);
  measure();
  current = target = scrollProgress();
  // Arriving part-way down (a # link, a reload) counts as engaged.
  if (current > 0 || scrollY > 2) engaged = true;
  load(aspect);
  wake();
}
