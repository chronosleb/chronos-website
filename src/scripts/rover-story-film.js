// The rover story (RoverStory.astro) as a film: our own rover, rendered ahead
// of time in Blender (rover-blender/story/), comes apart as a line drawing
// and is put together again as its section scrolls past. At the end the
// finished rover can be turned: 36 pictures around it. The same player as the
// site's other films draws them (redesign/pictures.js, glide.js).
import { ANNOTATIONS, PART_COPY } from "../data/rover.js";
import { GLIDE, GLIDE_LIGHT, SETTLE, glide } from "./redesign/glide.js";
import { Pictures, draw, light, pace } from "./redesign/pictures.js";
import { places, story, turntable } from "./rover-story-frames.js";
import {
  CHAPTERS,
  INSPECT,
  between,
  captionOpacity,
  chapterAt,
  clamp01,
  pictureAt,
  shortWay,
  smoother,
} from "./rover-story-math.js";
import { watchVisibility } from "./visibility.js";

const [WIDTH, HEIGHT] = places.size;
const LAST = places.progress.length - 1;
const LAST_MARK = places.progress[LAST]; // the scroll there
const STEP = 360 / places.turn.length; // degrees between the turntable's pictures
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class RoverStoryFilm {
  constructor(section) {
    section.roverStory = this;
    this.section = section;
    this.alive = true;
    this.listeners = [];
    this.sticky = section.querySelector(".rover-world");
    this.holder = section.querySelector(".rover-canvas");
    this.panels = [...section.querySelectorAll("[data-chapter]")];
    this.annotations = [...section.querySelectorAll("[data-rover-part]")];
    this.selection = section.querySelector(".story-selection");
    this.inspection = section.querySelector(".story-inspection");
    this.select = this.inspection.querySelector("select");
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.compact = matchMedia("(max-width: 760px)");
    this.view = { yaw: 0, zoom: 1 }; // the reader's own turn (degrees) and zoom
    this.progress = 0; // of the scroll, 0 to 1
    this.at = this.goal = 0; // the picture shown, and the one to go to
    this.moved = 0; // when the scroll last moved
    this.ticked = 0;
    this.frame = 0;
    this.stage = 0;
    this.pointer = null;
    this.visible = true;
    this.canvas = document.createElement("canvas");
    this.canvas.tabIndex = -1;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute(
      "aria-label",
      "The Chronos rover. At the end of the story, use the left and right arrow keys to turn it and plus or minus to zoom.",
    );
    this.context = this.canvas.getContext("2d");
    this.holder.prepend(this.canvas);
    this.tick = this.tick.bind(this);
    this.film = this.pictures(story, () => (this.visible ? 0 : Infinity));
    this.turn = null; // once it's near

    this.listen(window, "scroll", () => this.invalidate(), { passive: true });
    this.listen(window, "resize", () => this.measure(), { passive: true });
    this.listen(this.motion, "change", () => this.measure());
    this.listen(this.compact, "change", () => this.measure());
    this.listen(document, "visibilitychange", () => this.invalidate());
    this.listen(window, "pageshow", () => this.measure());
    this.resizer = new ResizeObserver(() => this.measure());
    this.resizer.observe(this.sticky);
    // From one screen away, so it's there when the reader arrives.
    this.observer = watchVisibility(
      this.sticky,
      { rootMargin: "100% 0px" },
      (visible) => {
        this.visible = visible;
        if (visible) this.invalidate();
      },
    );
    this.bindInput();
    this.measure();
  }

  pictures(film, rank) {
    // With reduced motion there's one picture, the finished rover.
    const order = film === story && this.motion.matches ? [LAST] : undefined;
    const set = new Pictures(film, {
      order,
      rank,
      skip: 2,
      changed: () => this.changed(),
    });
    // Its map of the motion too, or the first move would mix two pictures.
    if (!order && !light()) set.motionMap();
    return set;
  }

  listen(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    this.listeners.push(() =>
      target.removeEventListener(event, handler, options),
    );
  }

  changed() {
    if (!this.alive) return;
    // One picture lost on the way is no reason to give up: a near one shows.
    const lost = this.film.files.filter((file) => file.failed).length;
    if (!this.loaded && lost >= (this.film.still ? 1 : 3)) this.fail();
    else this.invalidate();
  }

  // No pictures: the page tells the story as text.
  fail() {
    this.dispose();
    this.section.classList.remove("rover-is-loading");
    this.section.classList.add("rover-unavailable");
    this.section.querySelector(".story-fallback").hidden = false;
    this.section.style.height = "auto";
  }

  measure() {
    if (!this.alive) return;
    const header =
      document.querySelector(".bar, .header")?.getBoundingClientRect().height ||
      72;
    const resized =
      this.viewport &&
      (this.viewport.w !== innerWidth || this.viewport.h !== innerHeight);
    const rect = this.section.getBoundingClientRect();
    // Resized in the middle of the story: stay at the same moment of it.
    const pinned =
      resized &&
      this.progress > 0 &&
      this.progress < 1 &&
      rect.top <= this.top + 1 &&
      rect.bottom >= this.top + this.sticky.clientHeight - 1;
    const previous = this.progress;
    this.top = header;
    this.section.style.setProperty("--story-header", `${header}px`);
    this.section.classList.toggle("rover-reduced-motion", this.motion.matches);
    if (!this.motion.matches && this.film.still) this.film.all();
    this.height = this.sticky.clientHeight;
    this.travel = this.motion.matches
      ? 0
      : Math.max(1100, this.height * (this.compact.matches ? 4.1 : 4.3));
    this.section.style.height = this.motion.matches
      ? "auto"
      : `${this.height + this.travel}px`;
    const ratio = Math.min(
      devicePixelRatio || 1,
      this.compact.matches ? 2 : 1.5,
    );
    const w = Math.round(this.holder.clientWidth * ratio);
    const h = Math.round(this.holder.clientHeight * ratio);
    if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ratio = ratio;
    this.drawn = null;
    this.viewport = { w: innerWidth, h: innerHeight };
    if (pinned && !this.motion.matches)
      window.scrollTo({
        top:
          scrollY +
          this.section.getBoundingClientRect().top -
          this.top +
          this.travel * previous,
        behavior: "instant",
      });
    this.invalidate();
  }

  invalidate() {
    if (this.alive && !this.frame)
      this.frame = requestAnimationFrame(this.tick);
  }

  tick(now) {
    this.frame = 0;
    if (!this.alive || document.hidden) return;
    const seconds = this.ticked ? (now - this.ticked) / 1000 : 0;
    this.ticked = now;
    const still = this.motion.matches;
    const raw = still
      ? 0
      : clamp01(
          (this.top - this.section.getBoundingClientRect().top) / this.travel,
        );
    const p = raw < 0.0003 ? 0 : raw > 0.9997 ? 1 : raw;
    if (p !== this.progress) this.moved = now;
    this.progress = p;
    this.goal = still ? LAST : pictureAt(p, places.progress);
    // The film plays on for a moment after the scroll, to a whole picture.
    const resting = now - this.moved > SETTLE;
    if (resting) this.goal = Math.round(this.goal);
    if (this.loaded && !still && seconds) {
      pace(seconds);
      const rate = light() ? GLIDE_LIGHT : GLIDE;
      this.at = glide(this.at, this.goal, Math.min(0.05, seconds), rate);
    } else this.at = this.goal;
    if (Math.abs(this.goal - this.at) < 0.02) this.at = this.goal;
    this.inspectionEnabled = Boolean(this.loaded) && (p >= INSPECT || still);
    // The turntable's pictures load near the end; without the motion, once
    // the reader turns the rover.
    const near = () => this.progress > 0.6 || (this.motion.matches && this.yaw);
    if (near() && !this.turn)
      this.turn = this.pictures(turntable, () =>
        this.visible && near() ? 1 : Infinity,
      );
    this.updateCaptions();
    this.slot = this.modelSlot();
    if (this.visible) this.draw();
    this.updateAnnotations();
    if (this.at !== this.goal || !resting) this.invalidate();
    else this.ticked = 0;
  }

  /** The space the rover has: beside the words, or below them on a phone. */
  modelSlot() {
    const w = this.holder.clientWidth;
    const h = this.holder.clientHeight;
    if (this.compact.matches) {
      // Below the caption as it really is, facts included. From chapter to
      // chapter that place moves smoothly.
      const holder = this.holder.getBoundingClientRect().top;
      const heights = this.panels.map(
        (panel) => panel.getBoundingClientRect().bottom - holder + 16,
      );
      let text = heights[0];
      for (let i = 1; i < CHAPTERS.length; i++)
        text +=
          (heights[i] - text) *
          smoother((this.progress - (CHAPTERS[i].start - 0.025)) / 0.05);
      const top = Math.max(h * 0.34, text);
      return {
        left: w * 0.035,
        top,
        width: w * 0.93,
        height: Math.max(80, h * 0.92 - top),
      };
    }
    return {
      left: w * 0.32,
      top: h * 0.065,
      width: w * 0.67,
      height: h * 0.84,
    };
  }

  /** How far the reader has turned the rover, in degrees; none of it before the end. */
  get yaw() {
    if (this.motion.matches) return this.view.yaw;
    const ready = smoother((this.progress - LAST_MARK) / (INSPECT - LAST_MARK));
    return ready < 1 ? shortWay(this.view.yaw) * ready : this.view.yaw;
  }

  draw() {
    const { slot } = this;
    const round = ((this.yaw % 360) + 360) % 360;
    const turned = this.turn && round > 0.01;
    const pick = turned
      ? this.turn.pick(round / STEP)
      : this.film.pick(this.at, this.goal);
    if (!pick) return;
    const film = pick.set === this.turn ? places.turn : places.story;
    const next = film[(pick.i + 1) % film.length];
    this.box = pick.part
      ? between(film[pick.i % film.length].box, next.box, pick.part)
      : film[pick.i % film.length].box;
    // The rover fills most of its picture: size the picture so that the rover
    // fills the slot.
    const [fillX, fillY] = places.fill;
    const scale =
      (Math.min(slot.width / fillX / WIDTH, slot.height / fillY / HEIGHT) /
        1.04) *
      this.view.zoom;
    const width = WIDTH * scale;
    const height = HEIGHT * scale;
    this.picture = {
      x: slot.left + (slot.width - width) / 2,
      y: slot.top + (slot.height - height) / 2,
      w: width,
      h: height,
    };
    const key = `${pick.key} ${turned} ${Object.values(this.picture).map(Math.round)}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.shown = turned ? null : pick.i + pick.part; // for the tests
    const { x, y } = this.picture;
    const { ratio } = this;
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    draw(this.context, pick, {
      box: [x * ratio, y * ratio, width * ratio, height * ratio],
    });
    if (!this.loaded) {
      this.loaded = true;
      this.section.classList.remove("rover-is-loading");
      this.invalidate();
    }
  }

  updateCaptions() {
    const still = this.motion.matches;
    const chapter = still ? 0 : chapterAt(this.progress);
    this.panels.forEach((panel, i) => {
      const opacity = still
        ? Number(i === 0)
        : captionOpacity(this.progress, i);
      panel.style.opacity = opacity;
      panel.style.visibility = opacity > 0.001 ? "visible" : "hidden";
      panel.inert = i !== chapter;
      panel.setAttribute("aria-hidden", String(i !== chapter));
    });
    if (this.stage !== chapter) this.showPart(null);
    this.stage = chapter;
    this.section.dataset.chapter = chapter;
    this.inspection.hidden = !this.inspectionEnabled;
    this.canvas.tabIndex = this.inspectionEnabled ? 0 : -1;
    this.section.classList.toggle("story-can-inspect", this.inspectionEnabled);
    this.section.querySelector(".story-scroll-cue").style.opacity =
      this.progress < 0.13 ? "1" : "0";
    if (!this.inspectionEnabled) {
      this.inspection.open = false;
      this.pointer = null;
      this.sticky.classList.remove("story-over-model");
    }
  }

  /** Where a labelled part is on the canvas now, in px. */
  partAt(part) {
    const { x, y, w, h } = this.picture;
    const i = Math.min(LAST, Math.floor(this.at));
    const a = places.story[i].parts[part];
    const b = places.story[Math.min(LAST, i + 1)].parts[part];
    const [fx, fy] = between(a, b, this.at - i);
    return [x + fx * w, y + fy * h];
  }

  // Each label stands on the empty ground beside the rover, and its line
  // follows the part from picture to picture.
  updateAnnotations() {
    if (!this.picture) return;
    const holder = this.holder.getBoundingClientRect();
    const panel = this.panels[this.stage].getBoundingClientRect();
    const sizes = this.annotations.map((label) => [
      label.offsetWidth,
      label.offsetHeight,
    ]);
    const { x, y, w, h } = this.picture;
    this.annotations.forEach((label, n) => {
      const { part, start, end, spot } = ANNOTATIONS[n];
      const [width, height] = sizes[n];
      const left = clamp(
        x + (spot.left ?? spot.right) * w - (spot.right ? width : 0),
        4,
        holder.width - width - 4,
      );
      const top =
        y + (spot.top ?? spot.bottom) * h - (spot.bottom ? height : 0);
      let alpha = this.motion.matches
        ? 0
        : smoother((this.progress - start) / 0.015) *
          (1 - smoother((this.progress - (end - 0.015)) / 0.015));
      // No room for it in this window: rather no label than one on the words.
      if (
        !this.loaded ||
        top < 0 ||
        top + height > holder.height ||
        (holder.left + left < panel.right &&
          holder.left + left + width > panel.left &&
          holder.top + top < panel.bottom &&
          holder.top + top + height > panel.top)
      )
        alpha = 0;
      // Its card goes with it, before another label comes.
      if (!alpha && this.select.value === part && !this.inspectionEnabled)
        this.showPart(null);
      label.style.opacity = alpha;
      label.style.visibility = alpha > 0.05 ? "visible" : "hidden";
      label.style.left = `${left}px`;
      label.style.top = `${top}px`;
      label.tabIndex = alpha > 0.5 ? 0 : -1;
      // The line starts at the edge of the label nearest to the part.
      const [partX, partY] = this.partAt(part);
      const toX = partX - left;
      const toY = partY - top;
      const fromX = clamp(toX, 0, width);
      const fromY = clamp(toY, 0, height);
      const line = label.firstElementChild.style;
      line.left = `${fromX}px`;
      line.top = `${fromY}px`;
      line.width = `${Math.hypot(toX - fromX, toY - fromY)}px`;
      line.transform = `rotate(${Math.atan2(toY - fromY, toX - fromX)}rad)`;
    });
  }

  /** Whether this point of the screen is on the rover. */
  hit(clientX, clientY) {
    if (!this.picture) return false;
    const r = this.holder.getBoundingClientRect();
    const x = (clientX - r.left - this.picture.x) / this.picture.w;
    const y = (clientY - r.top - this.picture.y) / this.picture.h;
    const [left, top, right, bottom] = this.box;
    // Its outline is rounder than the box around it: an oval that fills it.
    return (
      ((x * 2 - left - right) / (right - left)) ** 2 +
        ((y * 2 - top - bottom) / (bottom - top)) ** 2 <
      1
    );
  }

  showPart(part) {
    this.selection.hidden = !part;
    if (part) {
      this.inspection.open = false;
      const [name, text] = PART_COPY[part];
      this.selection.querySelector("strong").textContent = name;
      this.selection.querySelector("p").textContent = text;
    }
    this.select.value = part || "";
    this.selection.dataset.part = part || "";
  }

  overContent(target) {
    return (
      target instanceof Element &&
      Boolean(
        target.closest(
          "a,button,summary,select,input,label,.story-caption,.story-selection,.story-inspection",
        ),
      )
    );
  }

  turnBy(degrees) {
    this.view.yaw += degrees;
    this.invalidate();
  }

  zoom(delta) {
    this.view.zoom = clamp(this.view.zoom + delta, 0.85, 1.02);
    this.invalidate();
  }

  resetView() {
    this.view = { yaw: 0, zoom: 1 };
    this.invalidate();
  }

  bindInput() {
    // The canvas never takes a touch or click from the page: only one that
    // starts on the rover turns it, and only sideways.
    this.listen(window, "pointerdown", (e) => {
      if (!this.inspectionEnabled || e.button > 0 || this.overContent(e.target))
        return;
      if (!this.hit(e.clientX, e.clientY)) return;
      this.pointer = {
        id: e.pointerId,
        x: e.clientX,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        touch: e.pointerType === "touch",
      };
      if (e.pointerType === "mouse") e.preventDefault();
      this.canvas.focus({ preventScroll: true });
      this.sticky.setPointerCapture?.(e.pointerId);
    });
    this.listen(
      window,
      "pointermove",
      (e) => {
        if (!this.inspectionEnabled) return;
        const { pointer } = this;
        if (pointer?.id === e.pointerId) {
          const dx = Math.abs(e.clientX - pointer.startX);
          const dy = Math.abs(e.clientY - pointer.startY);
          if (Math.hypot(dx, dy) > 6 && (!pointer.touch || dx > dy))
            pointer.moved = true;
          if (pointer.moved) this.turnBy((e.clientX - pointer.x) * 0.4);
          pointer.x = e.clientX;
        } else if (e.pointerType === "mouse")
          this.sticky.classList.toggle(
            "story-over-model",
            !this.overContent(e.target) && this.hit(e.clientX, e.clientY),
          );
      },
      { passive: true },
    );
    for (const event of ["pointerup", "pointercancel"])
      this.listen(window, event, (e) => {
        if (this.pointer?.id === e.pointerId) this.pointer = null;
      });
    const keys = {
      ArrowLeft: () => this.turnBy(-STEP),
      ArrowRight: () => this.turnBy(STEP),
      "+": () => this.zoom(0.08),
      "=": () => this.zoom(0.08),
      "-": () => this.zoom(-0.08),
      0: () => this.resetView(),
      Escape: () => this.showPart(null),
    };
    this.listen(this.canvas, "keydown", (e) => {
      if (!this.inspectionEnabled || !Object.hasOwn(keys, e.key)) return;
      e.preventDefault();
      keys[e.key]();
    });
    this.listen(this.select, "change", () => this.showPart(this.select.value));
    this.listen(this.selection.querySelector("button"), "click", () =>
      this.showPart(null),
    );
    for (const label of this.annotations)
      this.listen(label, "click", () => this.showPart(label.dataset.roverPart));
    const actions = {
      in: () => this.zoom(0.08),
      out: () => this.zoom(-0.08),
      reset: () => this.resetView(),
    };
    for (const button of this.section.querySelectorAll("[data-story-view]"))
      this.listen(button, "click", actions[button.dataset.storyView]);
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    this.listeners.forEach((remove) => remove());
    this.resizer.disconnect();
    this.observer.disconnect();
    this.film.dispose();
    this.turn?.dispose();
    this.canvas.remove();
  }
}
