// The pictures of the site's films: the homepage's opening and lab
// (home/shots.js, home/machines.js), the objects on Services and Incubation
// (turntable.js) and the rover's build (program/build.js).
//
// - A film has 30 to 50 pictures, too few to move smoothly on their own. The
//   graphics chip draws the ones in between: each part of the picture slides
//   along its own way to the next, from a small map of the motion
//   (src/assets/motion/, scripts/make-motion.mjs).
// - Pictures are fetched nearest first, but kept packed. Only the few about
//   to be shown are unpacked, off the main thread.
// - The homepage's films come in two sizes (src/assets/small/,
//   scripts/make-small-film.mjs). One small picture of every film is fetched
//   before anything else and stays unpacked, so there's always something to
//   show. The large ones are for a line and a device seen to keep up with
//   them (`lean`); the others move with the small ones, and turn sharp where
//   the film stands still.
// - A slow device gets the light way: only the pictures themselves (some left
//   out while a film plays fast), and drawn only when the picture changes.
//   It's chosen when there's no graphics chip or little memory, or once the
//   film has been seen to struggle (pace).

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
// What the large pictures need: a line of 12 Mbit/s, and a device that unpacks
// one in 45 ms. A line has to be clearly faster before it's trusted again.
const LINE = 1500; // bytes in a millisecond
const TRUSTED = 2200;
const UNPACK_MS = 45;
const REST_MS = 120; // a film standing still this long turns sharp
// How many are unpacked at a time.
const HANDS = Math.min(4, Math.max(2, navigator.hardwareConcurrency >> 1 || 2));

const sets = new Set();
let fetching = 0;
let room = 6; // how many are fetched at a time: more on a line with a long way
let quickest = Infinity; // the least time one picture has taken, in ms
let unpacking = 0;
let unpackTime = 0; // how long a large picture takes to unpack, in ms
let struggles = 0;
let usual = 0; // how long a screen frame takes on average, in seconds
let lens = null; // draws the in-between pictures; null until it's needed
let weak = navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;

// How fast the line is, from the pictures themselves: what came while any of
// them was arriving. Until some have, it counts as slow, so the small ones
// come first.
let slowLine = true;
let arriving = 0;
let since = 0;
let spent = 0;
let got = 0;
function arrives() {
  if (!arriving++) since = performance.now();
}
function arrived(bytes) {
  const now = performance.now();
  got += bytes;
  spent += now - since;
  since = now;
  arriving--;
  if (got < 30000) return;
  const speed = got / Math.max(1, spent);
  if (speed < LINE) slowLine = true;
  else if (speed > TRUSTED) slowLine = false;
  // What came long ago counts for less and less.
  if (got > 400000) {
    got /= 2;
    spent /= 2;
  }
}

/** Whether films move with their small pictures, where they have them. */
const lean = () => weak || slowLine || unpackTime > UNPACK_MS;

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

let asking = false;
// All films a script starts at once are weighed together.
function fetchMore() {
  if (asking) return;
  asking = true;
  queueMicrotask(() => {
    asking = false;
    ask();
  });
}

function ask() {
  while (fetching < room) {
    let best = null;
    let least = Infinity;
    for (const set of sets) {
      const rank = set.soon();
      if (rank < least) [best, least] = [set, rank];
    }
    if (!best) return;
    const copy = best.next();
    if (copy) get(best, copy, least < 1);
  }
}

function get(set, copy, urgent) {
  if (copy.asked) return;
  copy.asked = true;
  fetching++;
  const asked = performance.now();
  fetch(copy.url, { priority: urgent ? "high" : "low" })
    .then((r) => {
      if (!r.ok) return Promise.reject(r.status);
      arrives();
      return r.blob().then(
        (blob) => {
          arrived(blob.size);
          copy.blob = blob;
        },
        (error) => {
          arrived(0);
          throw error;
        },
      );
    })
    .then(
      () => {
        // Pictures that take no longer than one alone does leave the line
        // idle between them: ask for more at a time. When they queue up, for
        // fewer, so the next urgent one doesn't wait behind them.
        const took = performance.now() - asked;
        quickest = Math.min(quickest, took);
        if (took < quickest * 1.7) room = Math.min(20, room + 1);
        else if (took > quickest * 3) room = Math.max(4, room - 1);
      },
      () => {
        // A line that dropped out for a moment gets two more tries.
        copy.tries = (copy.tries ?? 0) + 1;
        if (copy.tries < 3)
          setTimeout(() => {
            copy.asked = false;
            if (sets.has(set)) get(set, copy, urgent);
          }, 1500 * copy.tries);
        else copy.failed = true;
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
  // The stills go before a picture needed at once, and on a slow line only
  // the nearest is: it would be passed by the time the others are here.
  const waits = [...sets].some((set) => !set.settled);
  const rounds = Math.min(...[...sets].map((set) => set.soon()));
  for (const set of sets) {
    // The still of every film is unpacked before it's needed.
    for (const i of set.stills) {
      const copy = set.files[i].small;
      if (copy?.blob && !copy.busy && !copy.bitmap) unpack(set, copy);
    }
    if (now - set.shown > AWAY_MS) {
      set.drop();
      continue;
    }
    for (const [n, i] of set.wanted().entries()) {
      if (unpacking >= HANDS) return;
      const { full, small } = set.files[i];
      // Turning sharp waits until the films can be scrolled.
      const wish =
        !small || (set.sharpAt(i) && (full.blob || rounds > 2 || !lean()))
          ? full
          : small;
      // One that's about to be shown doesn't wait for its turn.
      if (!wish.asked && fetching < room + 3 && !waits && (n < 2 || !slowLine))
        get(set, wish, true);
      // Until it's here, its other copy will do.
      const copy = wish.blob || !small ? wish : wish === full ? small : full;
      if (copy.blob && !copy.busy && !sharp(set, copy)) unpack(set, copy);
    }
  }
}

// Unpacked, and large enough for the size it's shown at now.
const sharp = (set, { bitmap, little }) =>
  bitmap &&
  (little || bitmap.width >= Math.min(set.width, set.size[0] * 0.75) * 0.95);

async function unpack(set, copy) {
  copy.busy = true;
  unpacking++;
  const begun = performance.now();
  try {
    const bitmap = await bitmapOf(set, copy);
    letGo(copy); // a smaller one, from before the page grew
    copy.bitmap = bitmap;
    if (!copy.little) {
      const took = performance.now() - begun;
      unpackTime += (took - unpackTime) * (unpackTime ? 0.15 : 0.5);
      set.size ??= [bitmap.width, bitmap.height];
    }
    set.trim();
  } catch {
    copy.failed = true;
    copy.blob = null;
  }
  copy.busy = false;
  unpacking--;
  set.changed();
  unpackMore();
}

function bitmapOf(set, { blob, little }) {
  const options = { premultiplyAlpha: "premultiply" };
  // Shown much smaller than it is: unpack it at that size, so there's less to
  // send to the chip. Without one, the shrinking only costs time. A picture
  // got ready ahead of time has no width yet, and stays whole.
  if (
    !weak &&
    !little &&
    set.width &&
    set.size &&
    set.width < set.size[0] * 0.75
  ) {
    options.resizeWidth = set.width;
    options.resizeHeight = Math.round((set.width * set.size[1]) / set.size[0]);
    options.resizeQuality = "medium";
  }
  return createImageBitmap(blob, options);
}

export class Pictures {
  /**
   * `film` is { frames: [url, …], small: [url, …], motion: url }; `small` may
   * be missing. `rank()` says how soon it's needed (the lowest first;
   * Infinity, not now), `changed()` is called when there's something new to
   * draw, `order` the only pictures to fetch until `all()`, `stills` the
   * pictures to have ready before the film is needed, best first, `from` where
   * a film that plays by itself begins, `hold()` whether to wait for others,
   * `glides` whether it's drawn on every screen frame, so that it can catch up,
   * and `skip` how many steps to take at a time the light way, while it's fast.
   */
  constructor(
    film,
    {
      rank = () => 0,
      changed,
      order,
      stills = [],
      from,
      hold = () => false,
      glides = false,
      skip = 1,
    },
  ) {
    this.files = film.frames.map((url, i) => ({
      full: { url },
      small: film.small && { url: film.small[i], little: true },
    }));
    this.last = this.files.length - 1;
    this.still = Boolean(order);
    this.stills = film.small ? stills : [];
    this.ahead = [...this.stills];
    this.from = from;
    this.order = order ?? this.every();
    this.sharper = null; // what's left of the large ones, once they're worth it
    this.rank = rank;
    this.hold = hold;
    this.glides = glides;
    this.changed = changed;
    this.skip = skip;
    this.at = this.goal = this.speed = 0;
    this.moved = 0;
    this.behind = null; // where a film that was missing pictures has got to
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

  // The list being worked through: the small pictures, or the large ones once
  // the line and the device are up to them.
  queue() {
    if (this.small && !lean()) return (this.sharper ??= this.every());
    return this.order;
  }

  get small() {
    return !this.still && Boolean(this.files[0].small);
  }

  // How soon the next picture is needed, the lowest first. The stills come
  // before everything. Then the film on screen, a few of its pictures from all
  // over it before the ones in between, and the next film the same way, a
  // little behind it.
  soon() {
    if (this.hold()) return Infinity;
    const rank = this.rank();
    if (this.ahead.length) {
      const nth = this.stills.length - this.ahead.length;
      return Math.min(rank, 4) / 10 - 1 + nth * 1.4;
    }
    const left = this.queue().length;
    if (!left || rank === Infinity) return Infinity;
    const share = left / this.files.length;
    const round = share > 0.94 ? 0 : share > 0.87 ? 1 : share > 0.75 ? 2 : 3;
    // Two films ahead, a few pictures are enough for now.
    if (this.small && rank > 1 && round) return Infinity;
    // A film that plays by itself isn't what a visitor scrolls to next.
    return rank * 1.2 + round + (this.from === undefined ? 0 : 0.5);
  }

  next() {
    if (this.ahead.length) return this.files[this.ahead.shift()].small;
    const queue = this.queue();
    const i = queue.shift();
    if (this.skips(i)) return null;
    const { full, small } = this.files[i];
    return queue === this.order && this.small ? small : full;
  }

  // Whether picture i should be a large one now.
  sharpAt(i) {
    if (!this.small || !lean()) return true;
    return this.rests() && this.here().includes(i);
  }

  rests() {
    return performance.now() - this.moved > REST_MS;
  }

  // The picture the film stands at, or the two either side.
  here() {
    const { at } = this;
    return weak
      ? [Math.round(at)]
      : [...new Set([Math.floor(at), Math.ceil(at)])];
  }

  /** Fetch every picture, where only some were asked for. */
  all() {
    this.still = false;
    this.order = this.every();
    fetchMore();
  }

  // Every picture, in the order to fetch them.
  every() {
    const n = this.files.length;
    return this.from === undefined
      ? coarseToFine(n)
      : Array.from({ length: n }, (_, i) => (this.from + i) % n);
  }

  /** Whether its first still is asked for. */
  get settled() {
    return !this.stills.length || this.ahead.length < this.stills.length;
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
    if (this.small && lean() && this.rests()) return this.here();
    const fast = at !== goal && this.speed > 0.5;
    // The faster it plays, the more pictures it can do without.
    const step = fast
      ? Math.max(weak ? this.skip : 1, Math.min(4, Math.ceil(this.speed)))
      : 1;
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
    const held = this.files.filter((f) => f.full.bitmap || f.small?.bitmap);
    const spare = held.filter((f) => !wanted.includes(this.files.indexOf(f)));
    const far = (f) => Math.abs(this.files.indexOf(f) - this.at);
    spare.sort((a, b) => far(b) - far(a));
    for (const file of spare.slice(0, Math.max(0, held.length - KEEP)))
      this.let(file);
    // One copy of a picture is enough.
    for (const file of held)
      if (file.full.bitmap && file.small?.bitmap && !this.keeps(file))
        letGo(file.small);
  }

  keeps(file) {
    return this.stills.includes(this.files.indexOf(file));
  }

  // Let a picture go, but not a film's still: there's always one to show.
  let(file) {
    letGo(file.full);
    if (file.small && !this.keeps(file)) letGo(file.small);
  }

  drop() {
    this.files.forEach((file) => this.let(file));
  }

  dispose() {
    this.stills = [];
    this.drop();
    sets.delete(this);
  }

  /**
   * What to draw at `at` (0 to `last`) on the way to `goal`: one picture, or
   * the two either side; the nearest there is while those aren't ready, and
   * null when there's none. The same `key` means the same picture, as sharp.
   */
  pick(at, goal = at) {
    const now = performance.now();
    if (at !== this.at) this.moved = now;
    if (at !== this.at) this.speed = Math.abs(at - this.at);
    const past = (now - this.shown) / 1000;
    this.at = at;
    this.goal = goal;
    this.shown = now;
    fetchMore();
    unpackMore();
    // Pictures that were missing and are here now: the film catches up with
    // the scroll quickly, instead of jumping there.
    let place = at;
    if (this.behind !== null && past < 0.5)
      place = at + (this.behind - at) * Math.exp(-14 * past);
    let i = Math.floor(place);
    let part = Math.round((place - i) * 100) / 100;
    const plain = weak || (usual > STRAIN && this.speed > FAST);
    if (plain || part < 0.02 || part > 0.98) {
      i = Math.round(place);
      part = 0;
    }
    let a = this.bitmap(i);
    let b = part ? this.bitmap(i + 1) : null;
    if (!a || (part && !b)) {
      b = part = 0;
      i = this.nearest(Math.round(place));
      a = this.bitmap(i);
    }
    if (!a) return null;
    // Nothing near enough, and nothing further on: the film waits where it is.
    if (Math.abs(i + part - place) > 1.5 && this.nearest(Math.round(at)) === i)
      place = i;
    this.behind = this.glides && Math.abs(place - at) > 0.3 ? place : null;
    return {
      set: this,
      i,
      part,
      a,
      b: part ? b : null,
      key: `${i + part} ${a.width}`,
    };
  }

  /** Get ready to be shown at `at`, without being shown yet. */
  expect(at) {
    this.at = this.goal = at;
    this.moved = this.shown = performance.now();
    unpackMore();
  }

  /**
   * Whether there's no need to wait for picture i (the light way: the one it
   * shows for it): it's here, packed or not, or it won't come.
   */
  has(i) {
    const { full, small } = this.files[weak ? i - (i % this.skip) : i];
    return Boolean(full.blob || small?.blob || full.failed || small?.failed);
  }

  /** The picture nearest to i that can be shown now, or -1. */
  nearest(i) {
    for (let d = 0; d <= this.last; d++) {
      if (this.bitmap(i - d)) return i - d;
      if (this.bitmap(i + d)) return i + d;
    }
    return -1;
  }

  // Picture i as it can be shown now, the large one if it's here.
  bitmap(i) {
    const file = this.files[i];
    return file && (file.full.bitmap ?? file.small?.bitmap);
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

function letGo(copy) {
  copy.bitmap?.close();
  copy.bitmap = null;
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
  const image = b && lens ? lens.between(pick, Math.min(dw, a.width)) : a;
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
