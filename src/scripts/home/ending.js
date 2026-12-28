// The end of the opening, taken over from redesign/film.js: the last shot breaks into dots of itself (4 x 4 ordered dither), the dots flow into the name CHRONOS, and the pointer stirs them.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);
// Thirty thousand dots, each with two waves in it: looked up, not worked out.
const STEPS = 4096,
  WAVE = Float32Array.from({ length: STEPS }, (_, i) =>
    Math.sin((i / STEPS) * 2 * Math.PI),
  ),
  wave = (x) => WAVE[Math.round((x * STEPS) / (2 * Math.PI)) & (STEPS - 1)];
export function makeEnding(canvas, lastPicture, changed) {
  const ctx = canvas.getContext("2d"),
    art = new Image();
  let dots = null,
    flow = 0,
    px = -999,
    py = -999;
  art.onload = () => {
    dots = null;
    changed();
  };
  art.src = canvas.dataset.mark;
  const grid = () => {
    // Finer dots on a phone, so the name stays legible.
    const cell = canvas.clientWidth < 700 ? 3 : 6,
      w = Math.max(1, Math.ceil(canvas.clientWidth / cell)),
      h = Math.max(1, Math.ceil(canvas.clientHeight / cell));
    if (dots && dots.w === w && dots.h === h) return dots;
    canvas.width = w;
    canvas.height = h;
    const m = document.createElement("canvas");
    m.width = w;
    m.height = h;
    const mc = m.getContext("2d", { willReadFrequently: true }),
      ratio = 1919 / 512,
      mw = Math.min(w * (w < 200 ? 0.92 : 0.86), h * 0.6 * ratio),
      mh = mw / ratio;
    if (art.complete && art.naturalWidth)
      mc.drawImage(art, (w - mw) / 2, (h - mh) / 2 - h * 0.06, mw, mh);
    return (dots = {
      w,
      h,
      img: ctx.createImageData(w, h),
      mask: mc.getImageData(0, 0, w, h).data,
      light: null,
    });
  };
  // The last shot as light and dark, once it's here.
  const lightOf = (g) => {
    if (g.light) return g.light;
    const [img, sure] = lastPicture();
    if (!img) return null;
    const c = document.createElement("canvas");
    c.width = g.w;
    c.height = g.h;
    const cc = c.getContext("2d", { willReadFrequently: true }),
      s = Math.max(g.w / img.width, g.h / img.height),
      iw = img.width * s,
      ih = img.height * s;
    cc.drawImage(img, (g.w - iw) / 2, (g.h - ih) / 2, iw, ih);
    const d = cc.getImageData(0, 0, g.w, g.h).data;
    const l = new Float32Array(g.w * g.h);
    for (let i = 0; i < l.length; i++)
      l[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
    // While the very last picture isn't here yet, the nearest one stands in, but isn't kept.
    if (sure) g.light = l;
    return l;
  };
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect(),
      g = grid();
    px = ((e.clientX - r.left) / r.width) * g.w;
    py = ((e.clientY - r.top) / r.height) * g.h;
  });
  canvas.addEventListener("pointerleave", () => {
    px = py = -999;
  });
  /** `m`: 0 is the last shot in dots, 1 the name. `dt`: how long the dots have flowed, in seconds. */
  return (m, dt) => {
    flow += dt * 0.35;
    const { w, h, img, mask, ...g } = grid(),
      light = m < 1 ? lightOf(dots) : null,
      d = img.data,
      t = flow,
      reach = w / 11;
    void g;
    for (let y = 0; y < h; y++) {
      const ny = y / h,
        wy = Math.sin(ny * 3.2 + t * 0.7) * 1.8;
      for (let x = 0; x < w; x++) {
        const k = y * w + x,
          i = k * 4,
          nx = x / w,
          inside = mask[i + 3] > 100,
          warp = wy + wave(nx * 2.6 - t * 0.5 + ny * 1.7) * 1.4,
          f = (wave((nx * 1.6 + ny * 2.4) * 4 + warp + t * 0.3) + 1) / 2,
          near =
            px < 0 ? 0 : Math.max(0, 1 - Math.hypot(x - px, y - py) / reach);
        const goal = inside
            ? 0.45 + f * 0.5 + near * 0.45
            : f * f * f * f * 0.2,
          v = (light ? light[k] : 0) * (1 - m) + goal * m,
          lit = v > BAYER[((y & 3) << 2) | (x & 3)],
          hot = near > 0.25;
        d[i] = 238 + ((inside ? (hot ? 240 : 224) : 60) - 238) * m;
        d[i + 1] = 228 + ((inside ? (hot ? 196 : 133) : 130) - 228) * m;
        d[i + 2] = 214 + ((inside ? (hot ? 188 : 124) : 162) - 214) * m;
        d[i + 3] = lit ? (inside ? 255 : 255 - 105 * m) : 0;
      }
    }
    ctx.putImageData(img, 0, 0);
  };
}
