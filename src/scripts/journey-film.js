// The homepage journey as a film: frames rendered ahead of time in Blender
// (chronos-journey-blender/film/) and played back by scrolling. The device
// only draws pictures, so it looks the same on every phone and laptop.
//
// Five shots, one per chapter. Scrolling moves the camera through a shot and
// dissolves into the next between chapters. Frames load nearest first, coarse
// to fine, so there is always something sharp to draw; a visitor on a slow or
// metered connection gets one still per chapter instead.

import { LAST, clamp, shotsAt, shotTime, smooth } from "./journey-timeline.js";
import { watchVisibility } from "./visibility.js";

// Where each kind of frame keeps its subject (0-1 across, 0-1 down): the part
// that stays in view when the stage is a different shape from the frame.
const FOCUS = { wide: [0.64, 0.5], tall: [0.5, 0.28] };

export class JourneyFilm {
  // sources(aspect) resolves to { frames: [[url, …] × 5], stills: [url × 5] }.
  constructor(root, sources) {
    this.root = root;
    root.journeyExperience = this;
    this.sources = sources;
    this.holder = root.querySelector(".journey-media");
    this.stage = root.querySelector(".journey-stage");
    this.chapters = [...root.querySelectorAll(".journey-chapter")];
    this.status = root.querySelector(".journey-loading");
    this.alive = true;
    this.visible = false;
    this.current = 0;
    this.target = 0;
    this.frame = 0;
    this.shots = [];
    this.queue = [];
    this.loading = 0;
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.portrait = matchMedia("(max-aspect-ratio: 9/10)");
    // Phones and short screens set the words beside or below the film, not
    // over it: there a chapter's words change quickly, never two at once.
    this.split = matchMedia("(max-aspect-ratio: 9/10), (max-height: 520px)");
    const connection = navigator.connection;
    this.light =
      Boolean(connection?.saveData) ||
      /(^|-)2g$/.test(connection?.effectiveType || "");
    this.tick = this.tick.bind(this);
    this.request = () => {
      this.measure();
      this.schedule();
    };
    this.reshape = () => {
      this.resize();
      this.request();
    };
    this.preference = () => this.configure();
    this.rotate = () => this.load();
    this.move = (e) => {
      if (e.pointerType === "touch" || this.motion.matches) return;
      const r = this.stage.getBoundingClientRect();
      this.holder.style.setProperty(
        "--journey-look-x",
        ((e.clientX - r.left) / r.width - 0.5).toFixed(3),
      );
      this.holder.style.setProperty(
        "--journey-look-y",
        ((e.clientY - r.top) / r.height - 0.5).toFixed(3),
      );
    };
    this.leave = () => {
      this.holder.style.setProperty("--journey-look-x", 0);
      this.holder.style.setProperty("--journey-look-y", 0);
    };
    this.click = (e) => {
      if (e.target.closest("[data-journey-skip]")) return this.skip();
      const go = e.target.closest("[data-journey-go]");
      if (go) this.go(Number(go.dataset.journeyGo));
    };
    root.addEventListener("click", this.click);
    this.stage.addEventListener("pointermove", this.move);
    this.stage.addEventListener("pointerleave", this.leave);
    window.addEventListener("scroll", this.request, { passive: true });
    window.addEventListener("resize", this.reshape);
    document.addEventListener("visibilitychange", this.request);
    this.motion.addEventListener("change", this.preference);
    this.portrait.addEventListener("change", this.rotate);
    this.observer = watchVisibility(this.holder, {}, (visible) => {
      this.visible = visible;
      this.schedule();
    });
    this.configure();
  }

  // The animated film, or (reduced motion) the chapters as a page of stills.
  configure() {
    const still = this.motion.matches;
    this.root.classList.toggle("journey-enhanced", !still && !this.failed);
    this.root.classList.toggle("journey-reduced", still && !this.failed);
    this.measure();
    this.updateText();
    if (still) {
      this.canvas?.remove();
      this.canvas = null;
      this.root.dataset.journeyReady = "still";
      if (this.status) this.status.hidden = true;
      return;
    }
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("aria-hidden", "true");
      this.context = this.canvas.getContext("2d", { alpha: false });
      this.holder.append(this.canvas);
    }
    this.resize();
    this.load();
  }

  async load() {
    if (!this.canvas) return;
    const aspect = this.portrait.matches ? "tall" : "wide";
    if (aspect === this.aspect) return;
    this.aspect = aspect;
    const token = (this.token = {});
    let set;
    try {
      set = await this.sources(aspect);
    } catch {
      set = null;
    }
    if (!this.alive || token !== this.token) return;
    if (!set) return this.fail();
    // Let the page itself finish loading first: its fonts and styles matter
    // more than the film's frames, and the first still is already showing.
    if (document.readyState !== "complete")
      await new Promise((done) => {
        addEventListener("load", done, { once: true });
        setTimeout(done, 2500);
      });
    if (!this.alive || token !== this.token) return;
    // On a metered or very slow connection: one still per chapter.
    const lists = this.light
      ? set.stills.map((url) => [url])
      : set.frames.map((list, i) => (list.length ? list : [set.stills[i]]));
    this.stills = set.stills;
    this.shots = lists.map((list) => list.map((url) => ({ url })));
    this.queue = [];
    this.plan();
    this.pump();
  }

  // The order frames are fetched in: a frame of every shot first (a jump to
  // any chapter then has a picture), then the shot in view from coarse to
  // fine, then its neighbours, then the rest.
  plan() {
    const here = clamp(Math.floor(this.target + 0.5), 0, LAST);
    if (this.planned === here && this.queue.length) return;
    this.planned = here;
    const order = [];
    const key = (s) =>
      Math.round(shotTime(s, s) * (this.shots[s].length - 1)) || 0;
    for (let d = 0; d <= LAST; d++)
      for (const s of new Set([here + d, here - d]))
        if (this.shots[s]) order.push(this.shots[s][key(s)]);
    const near = [...this.shots.keys()].sort(
      (a, b) => Math.abs(a - here) - Math.abs(b - here),
    );
    for (const s of near) {
      const list = this.shots[s];
      for (const stride of [8, 4, 2, 1])
        for (let i = 0; i < list.length; i += stride) order.push(list[i]);
    }
    this.queue = [...new Set(order)].filter((f) => !f.state);
  }

  pump() {
    const limit = this.portrait.matches ? 4 : 6;
    while (this.alive && this.loading < limit && this.queue.length) {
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
          () => {
            frame.state = "failed";
            this.misses = (this.misses || 0) + 1;
          },
        )
        .then(() => {
          this.loading--;
          if (!this.alive) return;
          // A browser that can't show the film's AVIF frames gets the stills.
          if (this.misses >= 3 && !this.ready && !this.light)
            return this.stillsOnly();
          if (frame.state === "ready") this.draw();
          this.pump();
        });
    }
    if (!this.queue.length && !this.loading && !this.ready && this.shots.length)
      this.fail();
  }

  stillsOnly() {
    this.light = true;
    this.misses = 0;
    this.shots = this.stills.map((url) => [{ url }]);
    this.queue = [];
    this.plan();
    this.pump();
  }

  measure() {
    const header = Math.round(
      document.querySelector(".header")?.getBoundingClientRect().height || 92,
    );
    if (this.root.style.getPropertyValue("--journey-header") !== header + "px")
      this.root.style.setProperty("--journey-header", header + "px");
    this.header = header;
    if (this.motion.matches || this.failed) {
      this.target = LAST;
      return;
    }
    const r = this.root.getBoundingClientRect();
    this.target = clamp(
      ((header - r.top) / Math.max(1, r.height - this.stage.clientHeight)) *
        LAST,
      0,
      LAST,
    );
  }

  go(index) {
    if (this.motion.matches || this.failed) {
      this.chapters[index].scrollIntoView({
        behavior: "instant",
        block: "start",
      });
      return;
    }
    const r = this.root.getBoundingClientRect();
    window.scrollTo({
      top:
        scrollY +
        r.top -
        this.header +
        ((r.height - this.stage.clientHeight) * index) / LAST,
      behavior: "smooth",
    });
  }

  skip() {
    const content = document.querySelector("#home-content");
    if (!content) return;
    window.scrollTo({
      top: scrollY + content.getBoundingClientRect().top - this.header - 1,
      behavior: this.motion.matches ? "instant" : "smooth",
    });
    content.focus({ preventScroll: true });
  }

  updateText() {
    const simple = this.motion.matches || this.failed;
    this.chapters.forEach((el, i) => {
      const d = Math.abs(this.current - i);
      const active = simple || i === Math.round(this.current);
      el.dataset.active = String(active);
      el.style.setProperty(
        "--chapter-opacity",
        simple ? 1 : 1 - smooth(this.split.matches ? 0.42 : 0.3, 0.5, d),
      );
      el.style.setProperty(
        "--chapter-shift",
        simple ? "0px" : `${((this.current - i) * -26).toFixed(1)}px`,
      );
      if (simple) el.removeAttribute("aria-hidden");
      else el.setAttribute("aria-hidden", String(!active));
      el.inert = !simple && !active;
    });
    const index = Math.round(this.current);
    for (const el of this.root.querySelectorAll(
      ".journey-nav [data-journey-go]",
    ))
      if (!simple && Number(el.dataset.journeyGo) === index)
        el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    for (const el of this.root.querySelectorAll(
      ".journey-nav [data-journey-go]",
    ))
      el.toggleAttribute(
        "data-passed",
        !simple && Number(el.dataset.journeyGo) < index,
      );
    this.root.style.setProperty("--journey-progress", this.current / LAST);
  }

  schedule() {
    const active =
      this.alive && this.canvas && this.visible && !document.hidden;
    if (!active) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.last = 0;
      return;
    }
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  tick(time) {
    this.frame = 0;
    const dt = this.last ? Math.min(0.065, (time - this.last) / 1000) : 0.016;
    this.last = time;
    const before = this.current;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt * 8));
    if (Math.abs(this.current - this.target) < 0.0004)
      this.current = this.target;
    this.plan();
    this.pump();
    this.updateText();
    this.draw();
    // Keep going while the film is still catching up with the scroll.
    if (this.current !== this.target || before !== this.current)
      this.schedule();
    else this.last = 0;
  }

  resize() {
    if (!this.canvas) return;
    const width = this.holder.clientWidth;
    const height = this.holder.clientHeight;
    if (!width || !height) return;
    // No sharper than the frames themselves: more pixels would only cost time.
    const ratio = Math.min(devicePixelRatio || 1, 2, 1700 / width);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.draw();
  }

  // The nearest frame to `index` that has arrived, or nothing yet.
  nearest(shot, index) {
    const list = this.shots[shot];
    if (!list) return null;
    for (let d = 0; d < list.length; d++) {
      const a = list[index - d];
      if (a?.state === "ready") return a;
      const b = list[index + d];
      if (b?.state === "ready") return b;
    }
    return null;
  }

  paint(shot, time, alpha, moving) {
    const list = this.shots[shot];
    if (!list?.length) return false;
    const at = time * (list.length - 1);
    // At rest, exactly one frame: crisp. In motion, a blend of two: smooth.
    const index = moving ? Math.floor(at) : Math.round(at);
    const first = this.nearest(shot, index);
    if (!first) return false;
    this.cover(first.image, alpha);
    const part = at - index;
    const next = list[index + 1];
    if (
      moving &&
      part > 0.02 &&
      next?.state === "ready" &&
      first === list[index]
    )
      this.cover(next.image, alpha * part);
    return true;
  }

  // Draw an image over the whole stage, cropped around the frame's subject.
  cover(image, alpha) {
    const { width, height } = this.canvas;
    const scale = Math.max(
      width / image.naturalWidth,
      height / image.naturalHeight,
    );
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    const [fx, fy] = FOCUS[this.aspect] || FOCUS.wide;
    this.context.globalAlpha = alpha;
    this.context.drawImage(image, (width - w) * fx, (height - h) * fy, w, h);
  }

  draw() {
    if (!this.alive || !this.canvas?.width || !this.shots.length) return;
    const p = this.current;
    const moving = p !== this.target;
    const { from, to, mix } = shotsAt(p);
    let drawn = this.paint(from, shotTime(from, p), 1, moving);
    if (to >= 0 && mix > 0.004)
      drawn = this.paint(to, shotTime(to, p), drawn ? mix : 1, moving) || drawn;
    this.context.globalAlpha = 1;
    if (drawn && !this.ready) {
      this.ready = true;
      this.root.dataset.journeyReady = "true";
      if (this.status) this.status.hidden = true;
    }
  }

  // No pictures at all: the chapters stay as readable text, and say so.
  fail() {
    this.failed = true;
    this.canvas?.remove();
    this.canvas = null;
    this.root.classList.remove("journey-enhanced", "journey-reduced");
    this.root.classList.add("journey-fallback");
    this.root.dataset.journeyReady = "fallback";
    this.measure();
    this.updateText();
    if (this.status) {
      this.status.hidden = false;
      this.status.textContent =
        "The film couldn't load. The complete story is below, or continue to Chronos.";
    }
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.root.removeEventListener("click", this.click);
    this.stage.removeEventListener("pointermove", this.move);
    this.stage.removeEventListener("pointerleave", this.leave);
    window.removeEventListener("scroll", this.request);
    window.removeEventListener("resize", this.reshape);
    document.removeEventListener("visibilitychange", this.request);
    this.motion.removeEventListener("change", this.preference);
    this.portrait.removeEventListener("change", this.rotate);
    this.canvas?.remove();
    this.shots = [];
    this.queue = [];
    delete this.root.journeyExperience;
  }
}
