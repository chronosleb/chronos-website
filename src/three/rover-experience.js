import * as THREE from "three";
import { setupAssemblyRenderer } from "./robot-assembly.js";
import { loadChronosRover } from "./chronos-rover-model.js";
import { configureRoverEnvironment } from "./rover-environment.js";
import {
  storyState,
  captionOpacity,
  CHAPTERS,
  smoother,
  clamp01,
} from "./rover-story-math.js";
import { directRoverCamera } from "./rover-camera.js";
import { PART_COPY } from "../data/rover.js";
import { watchVisibility } from "./visibility.js";

export class ChronosRoverExperience {
  constructor(section) {
    section.roverExperience = this;
    this.section = section;
    this.kind = "chronos-rover-story";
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
    this.view = { yaw: 0, pitch: 0, zoom: 1 };
    this.progress = 0;
    this.pointer = null;
    this.stage = 0;
    this.abortController = new AbortController();
    try {
      setupAssemblyRenderer(this);
      configureRoverEnvironment(this);
    } catch (error) {
      this.fail(error);
      return;
    }
    const canvas = this.renderer.domElement;
    canvas.tabIndex = -1;
    canvas.setAttribute(
      "aria-label",
      "Chronos educational rover. At the end of the story, use arrow keys to orbit and plus or minus to zoom.",
    );
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.listen(window, "scroll", () => this.invalidate(), { passive: true });
    this.listen(window, "resize", () => this.measure(), { passive: true });
    this.listen(this.motion, "change", () => this.measure());
    this.listen(this.compact, "change", () => this.measure());
    this.listen(document, "visibilitychange", () => this.invalidate());
    this.listen(window, "pageshow", () => this.measure());
    this.resizeObserver = new ResizeObserver(() => this.measure());
    this.resizeObserver.observe(this.sticky);
    this.intersectionObserver = watchVisibility(this.sticky, {}, (visible) => {
      this.visible = visible;
      if (this.visible) this.invalidate();
    });
    this.visible = true;
    this.bindInput();
    this.measure();
    this.ready = loadChronosRover({ signal: this.abortController.signal })
      .then(async (model) => {
        if (!this.alive) {
          model.dispose();
          return;
        }
        this.model = model;
        this.scene.add(model.root);
        const ground = model.originalBounds.min.y;
        this.floor.position.y = ground - 0.003;
        this.grid.position.y = ground - 0.004;
        this.update();
        await this.renderer.compileAsync(this.scene, this.camera);
        if (!this.alive) return;
        this.loaded = true;
        section.classList.remove("rover-is-loading");
        this.invalidate();
      })
      .catch((error) => {
        if (this.alive && error.name !== "AbortError") this.fail(error);
      });
  }
  listen(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    this.listeners.push(() =>
      target.removeEventListener(event, handler, options),
    );
  }
  fail(error) {
    this.section.classList.remove("rover-is-loading");
    this.section.classList.add("rover-unavailable");
    this.section.querySelector(".story-fallback").hidden = false;
    this.section.style.height = "auto";
    console.error("Unable to prepare the rover story:", error);
  }
  measure() {
    if (!this.alive || !this.renderer) return;
    const header =
      document.querySelector(".bar, .header")?.getBoundingClientRect().height ||
      72;
    const resized =
        this.viewport &&
        (this.viewport.w !== innerWidth || this.viewport.h !== innerHeight),
      rect = this.section.getBoundingClientRect();
    const pinned =
        resized &&
        this.progress > 0 &&
        this.progress < 1 &&
        rect.top <= this.top + 1 &&
        rect.bottom >= this.top + this.sticky.clientHeight - 1,
      previous = this.progress;
    this.top = header;
    this.section.style.setProperty("--story-header", `${header}px`);
    this.section.classList.toggle("rover-reduced-motion", this.motion.matches);
    this.height = this.sticky.clientHeight;
    this.travel = this.motion.matches
      ? 0
      : Math.max(1100, this.height * (this.compact.matches ? 4.1 : 4.3));
    this.section.style.height = this.motion.matches
      ? "auto"
      : `${this.height + this.travel}px`;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.compact.matches ? 1.25 : 1.5),
    );
    const w = this.holder.clientWidth,
      h = this.holder.clientHeight;
    if (w && h) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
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
    if (!this.alive || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }
  update() {
    if (!this.alive || !this.model || document.hidden) return;
    const p = this.motion.matches
      ? 0
      : clamp01(
          (this.top - this.section.getBoundingClientRect().top) / this.travel,
        );
    this.progress = p < 0.0003 ? 0 : p > 0.9997 ? 1 : p;
    this.state = storyState(this.progress);
    if (this.motion.matches) this.state = { ...storyState(0), assembly: 1 };
    this.model.apply(this.state.assembly);
    this.model.setBlueprint(
      this.motion.matches ? 0 : this.state.blueprint,
      this.state.materialReveal,
    );
    this.model.root.rotation.set(0, 0, 0);
    this.model.root.updateMatrixWorld(true);
    this.floor.position.y = this.model.bounds().min.y - 0.00035;
    this.floor.material.opacity = 0.12 + 0.3 * this.state.materialReveal;
    this.grid.position.y = this.floor.position.y - 0.0002;
    this.inspectionEnabled =
      this.loaded && (this.progress >= 0.9 || this.motion.matches);
    this.frameCamera();
    this.updateCaptions();
    this.updateAnnotations();
    if (this.visible !== false && this.loaded) {
      const start = performance.now();
      this.renderer.render(this.scene, this.camera);
      const duration = performance.now() - start;
      this.renderStats ||= { frames: 0, totalMs: 0, maxMs: 0 };
      this.renderStats.frames++;
      this.renderStats.totalMs += duration;
      this.renderStats.maxMs = Math.max(this.renderStats.maxMs, duration);
    }
  }
  modelSlot() {
    const w = this.holder.clientWidth,
      h = this.holder.clientHeight;
    if (this.compact.matches) {
      // Fit below real caption content, including facts on short phones. Blend
      // caption extents at chapter changes so the camera never jumps at a cut.
      const heights = this.panels.map(
        (p) =>
          p.getBoundingClientRect().bottom -
          this.holder.getBoundingClientRect().top +
          16,
      );
      let textBottom = heights[0];
      for (let i = 1; i < CHAPTERS.length; i++)
        textBottom = THREE.MathUtils.lerp(
          textBottom,
          heights[i],
          smoother((this.progress - (CHAPTERS[i].start - 0.025)) / 0.05),
        );
      const top = Math.max(h * 0.34, textBottom);
      return {
        left: w * 0.035,
        top,
        width: w * 0.93,
        height: Math.max(80, h * 0.92 - top),
      };
    }
    const slotWidth = w * 0.67;
    return {
      left: w * this.state.x - slotWidth / 2,
      top: h * 0.065,
      width: slotWidth,
      height: h * 0.84,
    };
  }
  frameCamera() {
    const slot = this.modelSlot(),
      blend = this.motion.matches ? 1 : smoother((this.progress - 0.87) / 0.03);
    this.cameraDirection = directRoverCamera(
      this.camera,
      this.model,
      this.state,
      slot,
      { width: this.holder.clientWidth, height: this.holder.clientHeight },
      this.view,
      blend,
    );
    this.cameraSlot = slot;
  }
  updateCaptions() {
    const chapter = this.motion.matches ? 0 : this.state.chapter;
    this.panels.forEach((panel, i) => {
      const opacity = this.motion.matches
        ? i === 0
          ? 1
          : 0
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
    this.renderer.domElement.tabIndex = this.inspectionEnabled ? 0 : -1;
    this.section.classList.toggle("story-can-inspect", this.inspectionEnabled);
    this.section.querySelector(".story-scroll-cue").style.opacity =
      this.progress < 0.13 ? "1" : "0";
    if (!this.inspectionEnabled) {
      this.inspection.open = false;
      this.pointer = null;
      this.highlight(this.selected || null);
    }
  }
  updateAnnotations() {
    const rect = this.holder.getBoundingClientRect();
    this.annotations.forEach((label) => {
      const part = this.model.parts.find(
        (p) => p.key === label.dataset.roverPart,
      );
      if (!part) return;
      const start = Number(label.dataset.start),
        end = Number(label.dataset.end);
      let alpha =
        smoother((this.progress - start) / 0.015) *
        (1 - smoother((this.progress - (end - 0.015)) / 0.015));
      if (this.motion.matches) alpha = 0;
      const point = part.pivot
          .clone()
          .applyMatrix4(part.group.matrixWorld)
          .project(this.camera),
        x = ((point.x + 1) * rect.width) / 2,
        y = ((1 - point.y) * rect.height) / 2;
      if (
        point.z > 1 ||
        x < 5 ||
        x > rect.width - 25 ||
        y < rect.height * 0.12 ||
        y > rect.height * 0.88
      )
        alpha = 0;
      const panel = this.panels[this.stage].getBoundingClientRect();
      if (
        rect.left + x > panel.left - 90 &&
        rect.left + x < panel.right + 20 &&
        rect.top + y < panel.bottom + 30
      )
        alpha = 0;
      label.style.opacity = alpha;
      label.style.visibility = alpha > 0.05 ? "visible" : "hidden";
      label.style.left = `${Math.min(rect.width - 135, x + 12)}px`;
      label.style.top = `${Math.max(this.cameraSlot.top + 10, y - 10)}px`;
      label.tabIndex = alpha > 0.5 ? 0 : -1;
    });
  }
  hit(clientX, clientY) {
    if (!this.model) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    if (
      clientX < r.left ||
      clientX > r.right ||
      clientY < r.top ||
      clientY > r.bottom
    )
      return null;
    this.ndc.set(
      ((clientX - r.left) / r.width) * 2 - 1,
      (-(clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster
      .intersectObject(this.model.root, true)
      .find((hit) => hit.object.isMesh);
    return hit ? this.model.partFromObject(hit.object) : null;
  }
  highlight(part) {
    if (part === this.highlighted) return;
    this.highlightState?.forEach((saved, material) => {
      material.emissive.copy(saved.color);
      material.emissiveIntensity = saved.intensity;
    });
    this.highlightState = new Map();
    this.highlighted = part;
    if (part)
      for (const material of part.materials) {
        this.highlightState.set(material, {
          color: material.emissive.clone(),
          intensity: material.emissiveIntensity,
        });
        material.emissive.set(0x3c82a2);
        material.emissiveIntensity = 0.18;
      }
    this.invalidate();
  }
  showPart(part) {
    this.selected = part;
    this.selection.hidden = !part;
    if (part) {
      this.inspection.open = false;
      const copy = PART_COPY[part.key.split("-")[0]];
      this.selection.querySelector("strong").textContent =
        copy?.[0] || part.name;
      this.selection.querySelector("p").textContent =
        copy?.[1] || part.description;
    }
    this.select.value = part ? part.key.split("-")[0] : "";
    this.highlight(part);
  }
  overContent(target) {
    return (
      target instanceof Element &&
      !!target.closest(
        "a,button,summary,select,input,label,.story-caption,.story-selection,.story-inspection",
      )
    );
  }
  bindInput() {
    // Canvas pixels never intercept the page. Delegate input and capture only
    // when a ray really hits the model, leaving empty space and HTML alone.
    this.listen(window, "pointerdown", (e) => {
      if (!this.inspectionEnabled || e.button > 0 || this.overContent(e.target))
        return;
      const part = this.hit(e.clientX, e.clientY);
      if (!part) return;
      this.pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        part,
        type: e.pointerType,
      };
      if (e.pointerType === "mouse") e.preventDefault();
      this.renderer.domElement.focus({ preventScroll: true });
      this.sticky.setPointerCapture?.(e.pointerId);
    });
    this.listen(
      window,
      "pointermove",
      (e) => {
        if (!this.inspectionEnabled) return;
        if (this.pointer && this.pointer.id === e.pointerId) {
          const p = this.pointer,
            dx = e.clientX - p.x,
            dy = e.clientY - p.y,
            totalX = e.clientX - p.startX,
            totalY = e.clientY - p.startY;
          if (
            Math.hypot(totalX, totalY) > 6 &&
            (p.type !== "touch" || Math.abs(totalX) > Math.abs(totalY))
          )
            p.moved = true;
          if (p.moved) {
            this.view.yaw += dx * 0.007;
            this.view.pitch = THREE.MathUtils.clamp(
              this.view.pitch + dy * 0.003,
              -0.12,
              0.45,
            );
            this.invalidate();
          }
          p.x = e.clientX;
          p.y = e.clientY;
        } else if (e.pointerType === "mouse") {
          const part = this.overContent(e.target)
            ? null
            : this.hit(e.clientX, e.clientY);
          this.highlight(part || this.selected);
          this.sticky.classList.toggle("story-over-model", !!part);
        }
      },
      { passive: true },
    );
    this.listen(window, "pointerup", (e) => {
      if (this.pointer?.id === e.pointerId) {
        if (!this.pointer.moved) this.showPart(this.pointer.part);
        this.pointer = null;
      }
    });
    this.listen(window, "pointercancel", () => {
      this.pointer = null;
    });
    this.listen(this.renderer.domElement, "keydown", (e) => {
      if (!this.inspectionEnabled) return;
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "+",
          "=",
          "-",
          "0",
          "Escape",
        ].includes(e.key)
      )
        e.preventDefault();
      if (e.key === "ArrowLeft") this.view.yaw -= 0.12;
      if (e.key === "ArrowRight") this.view.yaw += 0.12;
      if (e.key === "ArrowUp")
        this.view.pitch = Math.max(-0.12, this.view.pitch - 0.08);
      if (e.key === "ArrowDown")
        this.view.pitch = Math.min(0.45, this.view.pitch + 0.08);
      if (e.key === "+" || e.key === "=") this.zoom(0.08);
      if (e.key === "-") this.zoom(-0.08);
      if (e.key === "0") this.resetView();
      if (e.key === "Escape") this.showPart(null);
      this.invalidate();
    });
    this.listen(this.select, "change", () =>
      this.showPart(
        this.model.parts.find(
          (p) =>
            p.key === this.select.value ||
            p.key.startsWith(this.select.value + "-"),
        ) || null,
      ),
    );
    this.listen(this.selection.querySelector("button"), "click", () =>
      this.showPart(null),
    );
    this.annotations.forEach((label) =>
      this.listen(label, "click", () =>
        this.showPart(
          this.model.parts.find((p) => p.key === label.dataset.roverPart),
        ),
      ),
    );
    this.section.querySelectorAll("[data-story-view]").forEach((button) =>
      this.listen(button, "click", () => {
        if (button.dataset.storyView === "reset") this.resetView();
        else this.zoom(button.dataset.storyView === "in" ? 0.08 : -0.08);
      }),
    );
  }
  zoom(delta) {
    this.view.zoom = THREE.MathUtils.clamp(this.view.zoom + delta, 0.85, 1.02);
    this.invalidate();
  }
  resetView() {
    this.view = { yaw: 0, pitch: 0, zoom: 1 };
    this.invalidate();
  }
  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.frame);
    this.abortController.abort();
    this.listeners.forEach((remove) => remove());
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.highlight(null);
    this.model?.dispose();
    this.environment?.dispose();
    for (const object of [this.floor, this.grid, this.stars, this.marsGround]) {
      object?.geometry.dispose();
      object?.material.dispose();
    }
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
