// The curriculum's scroll story. The chapters are ordinary document content
// that reads the same without JavaScript; this adds the pinned stage (wide
// screens and phones), the progress bar, scroll-played rover films and the application
// simulations (curriculum-track-sims.js). Native scrolling
// only: no scroll hijacking and no new dependencies.
import {
  FRAMES,
  KEEP,
  atlasCache,
  paintFrame,
  phaseOf,
} from "./curriculum-rover-films.js";
import { startTrackSims } from "./curriculum-track-sims.js";
import { scrollToY } from "./redesign/scroll.js";

const clamp = (value) => Math.min(1, Math.max(0, value));
const offCentre = (r, height) => Math.abs(r.top + r.bottom - height);

export function startCurriculum() {
  const root = document.querySelector("[data-curriculum]");
  if (!root || root.dataset.enhanced) return;
  const story = root.querySelector("[data-curriculum-story]");
  const aside = story.querySelector("[data-curriculum-aside]");
  const chapters = [...story.querySelectorAll("[data-curriculum-chapter]")];
  const links = [...aside.querySelectorAll("[data-progress-link]")];
  const fills = links.map((link) => link.querySelector("[data-progress-fill]"));
  const wide = matchMedia("(min-width: 1000px)");
  // One picture that stays on screen: beside the chapters on wide screens,
  // above them on upright phones. Tablets, and phones held sideways, keep a
  // picture in every chapter.
  const pinned = matchMedia(
    "(min-width: 1000px), (max-width: 699px) and (orientation: portrait)",
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const saveData = navigator.connection?.saveData === true;
  const filmsOn = () => !reduced.matches && !saveData;
  const view = (figure) => ({
    figure,
    canvas: figure.querySelector("[data-film-canvas]"),
    poster: figure.querySelector("[data-film-poster]"),
    phase: figure.querySelector("[data-film-phase]"),
    key: "",
  });
  const views = chapters.map((chapter) =>
    view(chapter.querySelector("[data-rover-film]")),
  );
  const scenes = views.map(({ figure }) => ({
    atlas: figure.dataset.atlas,
    phases: JSON.parse(figure.dataset.phases),
    caption: figure.dataset.caption,
    poster: figure.querySelector("[data-film-poster]").src,
  }));
  const stage = view(aside.querySelector("[data-curriculum-stage]"));
  const stageN = aside.querySelector("[data-stage-n]");
  const stageCaption = aside.querySelector("[data-stage-caption]");
  const progressN = aside.querySelector("[data-progress-n]");
  const progressStage = aside.querySelector("[data-progress-stage]");
  const cache = atlasCache(schedule);
  let active = -1;
  let stageIndex = -1;
  let queued = 0;

  function schedule() {
    if (!queued) queued = requestAnimationFrame(update);
  }

  // Show one stage in a figure: the film frame once its atlas is decoded,
  // the poster until then (and always, with reduced motion).
  function show(target, index, progress) {
    const frame = Math.round(progress * (FRAMES - 1));
    const atlas = filmsOn() ? cache.get(scenes[index].atlas) : null;
    const key = atlas ? `${index}:${frame}` : `${index}:poster`;
    if (target.key === key) return;
    target.key = key;
    if (atlas) paintFrame(target.canvas, atlas, frame);
    target.canvas.hidden = !atlas;
    target.poster.hidden = Boolean(atlas);
    target.phase.textContent = scenes[index].phases[atlas ? phaseOf(frame) : 3];
  }

  function showStage(index, progress) {
    if (index !== stageIndex) {
      stageIndex = index;
      stage.poster.src = scenes[index].poster;
      stageN.textContent = chapters[index].dataset.n;
      stageCaption.textContent = scenes[index].caption;
      stage.figure.classList.remove("is-entering");
      if (filmsOn()) {
        void stage.figure.offsetWidth; // restart the short fade
        stage.figure.classList.add("is-entering");
      }
    }
    show(stage, index, progress);
    // Have the next session's film ready by the time the reader gets there.
    if (filmsOn() && progress > 0.5 && index + 1 < chapters.length)
      cache.get(scenes[index + 1].atlas);
  }

  function select(index, progress) {
    if (index !== active) {
      active = index;
      chapters.forEach((chapter, i) => {
        chapter.dataset.active = String(i === index);
      });
      links.forEach((link, i) => {
        if (i === index) link.setAttribute("aria-current", "step");
        else link.removeAttribute("aria-current");
        link.dataset.state = i < index ? "done" : i === index ? "current" : "";
        fills[i].style.transform = `scaleX(${i < index ? 1 : 0})`;
      });
      progressN.textContent = chapters[index].dataset.n;
      progressStage.textContent = chapters[index].dataset.stage;
    }
    fills[index].style.transform = `scaleX(${progress.toFixed(3)})`;
  }

  function update() {
    queued = 0;
    const height = innerHeight;
    const box = story.getBoundingClientRect();
    if (box.bottom < -height || box.top > height * 1.5) return;
    // Below the pinned picture on phones, half-way down wide screens.
    const line = height * (wide.matches ? 0.5 : pinned.matches ? 0.6 : 0.4);
    let index = 0;
    chapters.forEach((chapter, i) => {
      if (chapter.getBoundingClientRect().top <= line) index = i;
    });
    const rect = chapters[index].getBoundingClientRect();
    const progress = clamp((line - rect.top) / (rect.height * 0.7));
    select(index, progress);
    if (pinned.matches) {
      showStage(index, progress);
      return;
    }
    // Elsewhere each figure plays as it rises from the bottom of the screen
    // to its upper quarter, and runs backwards on the way down.
    // Only the figures nearest the middle, as many as the cache keeps: on a
    // tall screen the others would push each other's films out, endlessly.
    views
      .map((target, i) => ({
        target,
        i,
        r: target.figure.getBoundingClientRect(),
      }))
      .filter(({ r }) => r.bottom >= 0 && r.top <= height)
      .sort((a, b) => offCentre(a.r, height) - offCentre(b.r, height))
      .slice(0, KEEP)
      .forEach(({ target, i, r }) =>
        show(target, i, clamp((height - r.top) / (height * 0.75))),
      );
  }

  function reset() {
    [stage, ...views].forEach((target) => {
      target.key = "";
    });
    stageIndex = -1;
    schedule();
  }

  // Jump links glide like the site's other in-page links (Lenis when it's
  // on), but stop below the sticky progress bar as well as the navbar.
  links.forEach((link, i) =>
    link.addEventListener("click", (event) => {
      // A new tab or window, asked for with a modifier key, still opens.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      const chapter = chapters[i];
      const margin = parseFloat(getComputedStyle(chapter).scrollMarginTop);
      scrollToY(chapter.getBoundingClientRect().top + scrollY - (margin || 0));
      history.replaceState(null, "", `#${chapter.id}`);
      chapter.querySelector("article").focus({ preventScroll: true });
    }),
  );
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  pinned.addEventListener("change", reset);
  reduced.addEventListener("change", reset);

  startTrackSims(root, reduced, saveData);

  aside.hidden = false;
  root.dataset.enhanced = "true";
  schedule();
}
