// One exhibit of the Programs page, as a film: a subject rendered ahead of
// time in Blender (chronos-journey-blender/film/shots/exhibit_*.py), alone on
// a transparent ground, and played back as its program scrolls past. The
// device only draws pictures, so every exhibit looks the same on any screen.
//
// A still of the exhibit is in the page itself (src/pages/programs/
// index.astro). On a large screen with motion allowed the film loads over it,
// coarse to fine; elsewhere one frame is all it needs.
import { SETTLE, glide, mix, onFrame } from "./redesign/glide.js";
import { watchVisibility } from "../three/visibility.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Where the network's text labels sit relative to their node, in pixels, as in
// the exhibit this replaced. `phone` ones are the few shown on a small screen.
const LABELS = {
  cs: { offset: [-26, -42], phone: true },
  security: { offset: [48, -26] },
  ai: { offset: [24, -34], phone: true },
  electronics: { offset: [-28, 36], phone: true },
  mechanics: { offset: [22, -42] },
  robotics: { offset: [-24, 32] },
  product: { offset: [18, 40], phone: true },
};

export class ExhibitFilm {
  // film: { frames: [url, …], labels?: { nodes, frames } } for this exhibit.
  constructor(holder, kind, film) {
    this.holder = holder;
    this.kind = kind;
    this.frames = film.frames.map((url) => ({ url }));
    this.sidecar = film.labels;
    this.alive = true;
    this.visible = false;
    this.cinematic = false;
    this.distance = 0;
    this.time = 0.5; // where the film is, 0-1
    this.moved = 0; // when the page last moved it
    this.ticked = 0;
    this.loading = 0;
    this.queue = [];
    this.frame = 0;
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.canvas = document.createElement("canvas");
    this.canvas.setAttribute("aria-hidden", "true");
    this.context = this.canvas.getContext("2d");
    holder.append(this.canvas);
    if (this.sidecar) this.labels = this.makeLabels();
    this.tick = this.tick.bind(this);
    this.move = (e) => {
      if (e.pointerType === "touch" || this.motion.matches) return;
      const r = holder.getBoundingClientRect();
      holder.style.setProperty(
        "--pe-look-x",
        ((e.clientX - r.left) / r.width - 0.5).toFixed(3),
      );
      holder.style.setProperty(
        "--pe-look-y",
        ((e.clientY - r.top) / r.height - 0.5).toFixed(3),
      );
    };
    this.leave = () => {
      holder.style.setProperty("--pe-look-x", 0);
      holder.style.setProperty("--pe-look-y", 0);
    };
    holder.addEventListener("pointermove", this.move);
    holder.addEventListener("pointerleave", this.leave);
    this.observer = watchVisibility(
      holder,
      { rootMargin: "300px 0px" },
      (visible) => {
        this.visible = visible;
        this.plan();
      },
    );
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(holder);
    this.resize();
  }

  /**
   * Follow the page: `distance` is how far this exhibit's scene is from the
   * one in view (0 when it is the one), `cinematic` whether scenes scroll past
   * a stage (a large screen with motion allowed) or are ordinary sections.
   */
  setProgress(distance, cinematic = false) {
    if (distance !== this.distance) this.moved = performance.now();
    this.distance = distance;
    this.cinematic = cinematic && !this.motion.matches;
    this.plan();
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  // The frame the film rests on: the middle of the move, the subject's best side.
  get rest() {
    return Math.round((this.frames.length - 1) / 2);
  }

  // What to fetch: the resting frame as soon as the exhibit is near, then,
  // where the film plays, the rest from coarse to fine.
  plan() {
    if (!this.alive || this.failed) return;
    const near = this.visible || Math.abs(this.distance) < 1.5;
    if (!near) return;
    const order = [this.frames[this.rest]];
    if (this.cinematic)
      for (const stride of [8, 4, 2, 1])
        for (let i = 0; i < this.frames.length; i += stride)
          order.push(this.frames[i]);
    this.queue = [...new Set(order)].filter((f) => !f.state);
    this.pump();
  }

  pump() {
    while (this.alive && this.loading < 4 && this.queue.length) {
      const frame = this.queue.shift();
      if (frame.state) continue;
      frame.state = "loading";
      this.loading++;
      const image = new Image();
      image.decoding = "async";
      image.src = frame.url;
      image
        .decode()
        .then(
          () => {
            frame.image = image;
            frame.state = "ready";
          },
          () => (frame.state = "failed"),
        )
        .then(() => {
          this.loading--;
          if (!this.alive) return;
          if (frame.state === "ready") this.draw();
          else if (frame === this.frames[this.rest] && !this.ready) this.fail();
          this.pump();
        });
    }
  }

  tick(now) {
    this.frame = 0;
    if (!this.alive) return;
    const seconds = this.ticked
      ? Math.min(0.05, (now - this.ticked) / 1000)
      : 0;
    this.ticked = now;
    const last = this.frames.length - 1;
    const resting = !this.cinematic || now - this.moved > SETTLE;
    // Half a scene either side of this one, the film runs start to finish,
    // and glides to rest on a whole frame when the page stops.
    let target = this.cinematic ? clamp(0.5 - this.distance * 0.5, 0, 1) : 0.5;
    if (resting) target = onFrame(target, last);
    // Off screen, there's nothing to ease: be where the page is.
    this.time =
      this.cinematic && this.visible
        ? glide(this.time, target, seconds)
        : target;
    if (Math.abs(target - this.time) * last < 0.02) this.time = target;
    this.draw();
    if (this.time !== target || !resting)
      this.frame = requestAnimationFrame(this.tick);
    else this.ticked = 0;
  }

  resize() {
    const width = this.holder.clientWidth;
    const height = this.holder.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.draw();
  }

  // The nearest frame to `index` that has arrived, or nothing yet.
  nearest(index) {
    for (let d = 0; d < this.frames.length; d++) {
      const a = this.frames[index - d];
      if (a?.state === "ready") return [a, index - d];
      const b = this.frames[index + d];
      if (b?.state === "ready") return [b, index + d];
    }
    return [];
  }

  draw() {
    const { width, height } = this.canvas;
    if (!this.alive || !width || !height) return;
    const pos = this.time * (this.frames.length - 1);
    const [frame, index] = this.nearest(Math.round(pos));
    if (!frame) return;
    // Between two frames that are both here, a mix of them.
    const part = pos % 1;
    const a = this.frames[Math.floor(pos)].image;
    const b = this.frames[Math.ceil(pos)].image;
    const mixed = a && b && part > 0.02 && part < 0.98;
    // The whole subject, as large as fits: never cropped.
    const image = frame.image;
    const scale = Math.min(
      width / image.naturalWidth,
      height / image.naturalHeight,
    );
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    if (mixed) mix(this.context, a, b, part, x, y, w, h);
    else mix(this.context, image, null, 0, x, y, w, h);
    if (this.labels) {
      const css = width / this.holder.clientWidth;
      this.placeLabels(index, x / css, y / css, w / css, h / css);
    }
    if (!this.ready) {
      this.ready = true;
      this.holder.dataset[this.kind + "Ready"] = "true";
    }
  }

  // The network's disciplines, as text beside their nodes.
  makeLabels() {
    return this.sidecar.nodes
      .map((node, i) => ({ node, i, ...LABELS[node.id] }))
      .filter((label) => label.offset)
      .map((label) => {
        const text = document.createElement("span");
        text.className = "pe-network-label";
        text.dataset.domain = label.node.id;
        text.setAttribute("aria-hidden", "true");
        text.textContent = label.node.name;
        const leader = document.createElement("i");
        leader.className = "pe-network-leader";
        leader.setAttribute("aria-hidden", "true");
        text.hidden = leader.hidden = true;
        this.holder.append(leader, text);
        return { ...label, text, leader };
      });
  }

  placeLabels(index, x, y, w, h) {
    const small = this.holder.clientWidth < 520;
    const positions = this.sidecar.frames[index];
    for (const label of this.labels) {
      const shown = !small || label.phone;
      label.text.hidden = label.leader.hidden = !shown;
      if (!shown) continue;
      const nx = x + positions[label.i * 2] * w;
      const ny = y + positions[label.i * 2 + 1] * h;
      const k = small ? 0.7 : 1;
      const ly = ny + label.offset[1] * k;
      // A label that would run off the exhibit goes to the node's other side.
      const room = this.holder.clientWidth - label.text.offsetWidth - 4;
      let lx = nx + label.offset[0] * k;
      let right = label.offset[0] >= 0;
      if (right && lx > room) {
        right = false;
        lx = nx - Math.max(36, Math.abs(label.offset[0])) * k;
      } else if (!right && lx - label.text.offsetWidth < 4) {
        right = true;
        lx = nx + Math.max(36, Math.abs(label.offset[0])) * k;
      }
      label.text.style.left = `${lx}px`;
      label.text.style.top = `${ly}px`;
      label.text.style.transform = `translate(${right ? "0" : "-100%"}, -50%)`;
      const length = Math.hypot(lx - nx, ly - ny);
      const gap = Math.min(length, 16);
      label.leader.style.left = `${nx}px`;
      label.leader.style.top = `${ny}px`;
      label.leader.style.width = `${Math.max(0, length - gap - 3)}px`;
      label.leader.style.transform = `rotate(${Math.atan2(ly - ny, lx - nx)}rad) translateX(${gap}px)`;
    }
  }

  // No picture: the still in the page stays, and the exhibit says so.
  fail() {
    this.failed = true;
    this.canvas.remove();
    this.holder.dataset[this.kind + "Ready"] = "error";
    const message = document.createElement("p");
    message.className = `pe-${this.kind}-status`;
    message.textContent = "This exhibit couldn't load. Please reload the page.";
    this.holder.append(message);
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.resizer.disconnect();
    this.holder.removeEventListener("pointermove", this.move);
    this.holder.removeEventListener("pointerleave", this.leave);
    this.canvas.remove();
    for (const label of this.labels || []) {
      label.text.remove();
      label.leader.remove();
    }
  }
}
