// The pictures of the site's films: the homepage's five chapters (film.js),
// the lab's objects (turntable.js), the exhibit films (exhibit-film.js) and
// the rover story (rover-story-film.js).
//
// - A film has 30 to 50 pictures, too few to move smoothly on their own. The
//   graphics chip draws the ones in between: each part of the picture slides
//   along its own way to the next, from a small map of the motion
//   (src/assets/motion/, scripts/make-motion.mjs).
// - Pictures are fetched nearest first, but kept packed. Only the few about
//   to be shown are unpacked, off the main thread.
// - A slow device gets the light way: smaller, only the pictures themselves
//   (some left out while a film plays fast), and drawn only when the picture
//   changes. It's chosen when there's no graphics chip or little memory, or
//   once the film has been seen to struggle (pace).

const KEEP = 7; // unpacked pictures held, for each film
const AWAY_MS = 2000; // a film not shown for this long lets them go
// Seconds: a screen frame slower than this is a struggle; one far slower is
// the browser pausing a page that's out of sight, which says nothing.
const SLOW = 0.04;
const PAUSED = 0.4;
// Slower than this on average is a strain: in-between pictures are then
// drawn only while a film moves slowly, when they're seen. Sending every
// picture to the chip is most of the work of a fast scroll.
const STRAIN = 0.021; // seconds
const FAST = 0.3; // pictures passed in one screen frame

const sets = new Set();
let fetching = 0;
let unpacking = 0;
let struggles = 0;
let usual = 0; // how long a screen frame takes on average, in seconds
let lens = null; // draws the in-between pictures; null until it's needed
let weak = navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;

/** Whether this device gets the light way. */
export const light = () => weak;

function lighten() {
  if (weak) return;
  weak = true;
  for (const set of sets) {
    set.drop();
    set.changed();
  }
}

/** Say how long a moving film's last screen frame took, in seconds. */
export function pace(seconds) {
  if (seconds > PAUSED || document.hidden) return;
  usual += (seconds - usual) * 0.1;
  struggles = seconds > SLOW ? struggles + 1 : Math.max(0, struggles - 1);
  if (struggles > 12) lighten();
}

/** Every 16th first, then every 8th, …: there's soon one near any point. */
const coarseToFine = (n) => {
  const order = new Set();
  for (const stride of [16, 8, 4, 2, 1])
    for (let i = 0; i < n; i += stride) order.add(i);
  return [...order];
};

function fetchMore() {
  while (fetching < 6) {
    let best = null;
    let least = Infinity;
    for (const set of sets) {
      const rank = set.order.length ? set.rank() : Infinity;
      if (rank < least) [best, least] = [set, rank];
    }
    if (!best) return;
    const i = best.order.shift();
    if (!best.skips(i)) get(best, best.files[i]);
  }
}

function get(set, file) {
  if (file.asked) return;
  file.asked = true;
  fetching++;
  fetch(file.url)
    .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
    .then(
      (blob) => (file.blob = blob),
      () => {
        file.failed = true;
        set.changed();
      },
    )
    .finally(() => {
      fetching--;
      unpackMore();
      fetchMore();
    });
}

function unpackMore() {
  const now = performance.now();
  for (const set of sets) {
    if (now - set.shown > AWAY_MS) {
      set.drop();
      continue;
    }
    for (const i of set.wanted()) {
      if (unpacking > 2) return;
      const file = set.files[i];
      // One that's about to be shown doesn't wait for its turn.
      if (!file.asked && fetching < 9) get(set, file);
      if (file.blob && !file.busy && !sharp(set, file)) unpack(set, file);
    }
  }
}

// Unpacked, and large enough for the size it's shown at now.
const sharp = (set, { bitmap }) =>
  bitmap && bitmap.width >= Math.min(set.width, set.size[0] * 0.75) * 0.95;

async function unpack(set, file) {
  file.busy = true;
  unpacking++;
  try {
    const bitmap = await bitmapOf(set, file.blob);
    letGo(file); // a smaller one, from before the page grew
    file.bitmap = bitmap;
    set.size ??= [bitmap.width, bitmap.height];
    set.trim();
  } catch {
    file.failed = true;
    file.blob = null;
  }
  file.busy = false;
  unpacking--;
  set.changed();
  unpackMore();
}

function bitmapOf(set, blob) {
  const options = { premultiplyAlpha: "premultiply" };
  // Shown much smaller than it is: unpack it at that size, so there's less to
  // send to the chip. Without one, the shrinking only costs time. A picture
  // got ready ahead of time has no width yet, and stays whole.
  if (!weak && set.width && set.size && set.width < set.size[0] * 0.75) {
    options.resizeWidth = set.width;
    options.resizeHeight = Math.round((set.width * set.size[1]) / set.size[0]);
    options.resizeQuality = "medium";
  }
  return createImageBitmap(blob, options);
}

export class Pictures {
  /**
   * `film` is { frames: [url, …], motion: url }. `rank()` says how soon it's
   * needed (the lowest first; Infinity, not now), `changed()` is called when
   * there's something new to draw, `order` the only pictures to fetch until
   * `all()`, and `skip` how many steps to take at a time the light way, while it's fast.
   */
  constructor(film, { rank = () => 0, changed, order, skip = 1 }) {
    this.files = film.frames.map((url) => ({ url }));
    this.last = this.files.length - 1;
    this.still = Boolean(order);
    this.order = order ?? coarseToFine(this.files.length);
    this.rank = rank;
    this.changed = changed;
    this.skip = skip;
    this.at = this.goal = this.speed = 0;
    this.shown = -Infinity;
    this.width = 0; // how wide it's drawn, in pixels
    this.size = null; // how large the pictures are
    this.motion = film.motion;
    this.map = null;
    sets.add(this);
    lens ??= weak ? null : makeLens();
    if (!lens) weak = true;
    fetchMore();
  }

  /** Fetch every picture, where only some were asked for. */
  all() {
    this.still = false;
    this.order = coarseToFine(this.files.length);
    fetchMore();
  }

  // The light way leaves pictures out, until the film slows down over them.
  skips(i) {
    return weak && i % this.skip && i !== this.last;
  }

  // The pictures to have ready, most urgent first: here, where the film is
  // heading, half-way there, and the next few.
  wanted() {
    const { at, goal, last } = this;
    if (this.still) return [Math.round(at)];
    const fast = at !== goal && this.speed > 0.5;
    const step = weak && fast ? this.skip : 1;
    const way = goal < at ? -step : step;
    const places = [Math.floor(at), Math.ceil(at), Math.floor(goal)];
    places.push(Math.ceil(goal), (at + goal) / 2);
    for (let k = 1; k < 4; k++) places.push(at + way * k);
    const list = places.map((x) =>
      Math.min(last, Math.max(0, Math.round(x / step) * step)),
    );
    return [...new Set(list)].slice(0, KEEP);
  }

  trim() {
    const wanted = this.wanted();
    const spare = this.files.filter(
      (f, i) => f.bitmap && !wanted.includes(i) && !f.busy,
    );
    const far = (f) => Math.abs(this.files.indexOf(f) - this.at);
    spare.sort((a, b) => far(b) - far(a));
    const held = this.files.filter((f) => f.bitmap).length;
    for (const file of spare.slice(0, Math.max(0, held - KEEP))) letGo(file);
  }

  drop() {
    this.files.forEach(letGo);
  }

  dispose() {
    this.drop();
    sets.delete(this);
  }

  /**
   * What to draw at `at` (0 to `last`) on the way to `goal`: one picture, or
   * the two either side; the nearest there is while those aren't ready, and
   * null when there's none. The same `key` means the same picture, as sharp.
   */
  pick(at, goal = at) {
    if (at !== this.at) this.speed = Math.abs(at - this.at);
    this.at = at;
    this.goal = goal;
    this.shown = performance.now();
    fetchMore();
    unpackMore();
    let i = Math.floor(at);
    let part = Math.round((at - i) * 100) / 100;
    const plain = weak || (usual > STRAIN && this.speed > FAST);
    if (plain || part < 0.02 || part > 0.98) {
      i = Math.round(at);
      part = 0;
    }
    const b = part ? this.files[i + 1].bitmap : null;
    let a = this.files[i].bitmap;
    if (!a || (part && !b)) {
      const near = Math.round(at);
      a = part = 0;
      for (let d = 0; d <= this.last && !a; d++) {
        i = this.files[near - d]?.bitmap ? near - d : near + d;
        a = this.files[i]?.bitmap;
      }
    }
    if (!a) return null;
    return {
      set: this,
      i,
      part,
      a,
      b: part ? b : null,
      key: `${i + part} ${a.width}`,
    };
  }

  // The map of the motion, as a texture, once there's a use for it.
  motionMap() {
    if (this.motion) {
      const url = this.motion;
      this.motion = null;
      fetch(url)
        .then((r) => r.blob())
        .then((blob) =>
          createImageBitmap(blob, {
            premultiplyAlpha: "none",
            colorSpaceConversion: "none",
          }),
        )
        .then((image) => {
          this.map = lens?.texture(image);
          this.mapRows = image.height / this.last;
        })
        .catch(() => {});
    }
    return this.map;
  }
}

function letGo(file) {
  file.bitmap?.close();
  file.bitmap = null;
}

/**
 * Draw a pick on a canvas: the whole picture, or filling it (`cover`); or in
 * a part of it (`box`: x, y, width and height).
 */
export function draw(context, pick, { cover = false, alpha = 1, box } = {}) {
  const { width, height } = context.canvas;
  const [x, y, w, h] = box ?? [0, 0, width, height];
  const { a, b, set } = pick;
  const s = Math[cover ? "max" : "min"](w / a.width, h / a.height);
  const dw = a.width * s;
  const dh = a.height * s;
  set.width = Math.round(dw);
  const image = b && lens ? lens.between(pick, Math.min(dw, set.size[0])) : a;
  context.globalAlpha = alpha;
  context.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  context.globalAlpha = 1;
}

// ---- The in-between pictures. Both pictures slide along the map of their
// motion to the same moment, and are mixed there. One small canvas off the
// page serves every film.
const VERTEX = `
attribute vec2 q;
varying vec2 p;
void main() {
  p = vec2(q.x, 1.0 - q.y);
  gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0);
}`;
// `row`: where this pair's map starts and how tall it is in the stack, half
// a cell of it, and whether there's a map yet. See motion.py for the colours.
const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform sampler2D a, b, map;
uniform vec4 row;
uniform float part;
void main() {
  float y = clamp(p.y, row.z, 1.0 - row.z);
  vec3 m = texture2D(map, vec2(p.x, row.x + y * row.y)).rgb * 255.0;
  vec2 way = (m.rg - 127.0) / 127.0 * m.b / 1000.0 * row.w;
  gl_FragColor = mix(
    texture2D(a, p - way * part),
    texture2D(b, p + way * (1.0 - part)),
    part
  );
}`;

function makeLens() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    depth: false,
    antialias: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  // Some browsers stand in for a missing chip with a program, and don't say
  // so: that's slower than drawing no in-between pictures at all.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const chip = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip))
    return null;
  canvas.addEventListener("webglcontextlost", () => {
    lens = null;
    lighten();
  });
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const corners = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(
    gl.getAttribLocation(program, "q"),
    2,
    gl.FLOAT,
    false,
    0,
    0,
  );
  const at = (name) => gl.getUniformLocation(program, name);
  ["a", "b", "map"].forEach((name, unit) => gl.uniform1i(at(name), unit));
  const row = at("row");
  const part = at("part");

  const fill = (texture, image) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  };
  const texture = (image) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    fill(made, image);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return made;
  };
  // The last few pictures stay on the chip: each is sent there once.
  const sent = new Map();
  const use = (unit, image) => {
    let made = sent.get(image);
    if (made) sent.delete(image);
    else if (sent.size > 4) {
      const [oldest] = sent.keys();
      made = sent.get(oldest);
      sent.delete(oldest);
      gl.activeTexture(gl.TEXTURE3);
      fill(made, image);
    } else made = texture(image);
    sent.set(image, made);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
  };

  return {
    texture,
    between(pick, width) {
      const { set, a, b, i } = pick;
      const w = Math.round(width);
      const h = Math.round((width * a.height) / a.width);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      use(0, a);
      use(1, b);
      const map = set.motionMap();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, map);
      const tall = 1 / set.last;
      gl.uniform4f(row, i * tall, tall, 0.5 / (set.mapRows ?? 1), map ? 1 : 0);
      gl.uniform1f(part, pick.part);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
  };
}
