// Blender films replace the flat canvas simulations. Native video decoders do
// the work: no WebGL, frame atlases, physics loop or requestAnimationFrame here.
import tracks from "../assets/application-rover/readouts.json";

export function startTrackSims(root, reduced, saveData) {
  const toggle = root.querySelector("[data-sims-toggle]");
  const items = [...root.querySelectorAll("video[data-track-sim]")].map(
    (video) => ({
      video,
      cues: tracks[video.dataset.trackSim].cues,
      readout: video.closest("article").querySelector("[data-sim-readout]"),
      visible: false,
    }),
  );
  if (!items.length || !toggle) return;
  // With reduced motion or Save-Data, only the visitor's Play starts them.
  const waits = () => reduced.matches || saveData;
  let paused = waits();

  function read(item) {
    const time = item.video.currentTime;
    const cue =
      item.cues.findLast((entry) => entry.time <= time) || item.cues[0];
    if (item.readout.textContent !== cue.text)
      item.readout.textContent = cue.text;
  }

  function update() {
    for (const item of items) {
      const { video } = item;
      if (paused || !item.visible || document.hidden) {
        video.pause();
        continue;
      }
      if (!video.hasAttribute("src")) {
        // Reduced motion and visitors who never reach the applications don't
        // download the films. A static Blender poster is always available.
        video.src = video.dataset.src;
        video.load();
      }
      if (video.paused)
        video.play().catch((error) => {
          // An autoplay restriction leaves the poster and an explicit Play
          // action. An AbortError just means it scrolled offscreen.
          if (error.name === "NotAllowedError") setPaused(true);
        });
    }
  }

  function setPaused(value) {
    paused = value;
    toggle.textContent = paused ? "Play simulations" : "Pause simulations";
    update();
  }

  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const item = items.find(({ video }) => video === entry.target);
      item.visible = entry.isIntersecting;
    }
    update();
  });
  const onMotion = () => setPaused(waits());
  const onToggle = () => setPaused(!paused);
  const listeners = items.map((item) => {
    const onTime = () => read(item);
    item.video.addEventListener("timeupdate", onTime);
    seen.observe(item.video);
    read(item);
    return onTime;
  });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", onMotion);
  toggle.addEventListener("click", onToggle);
  // The current site uses full document navigation. Also release observers
  // and media if an Astro client navigation is introduced later.
  document.addEventListener(
    "astro:before-swap",
    () => {
      seen.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", onMotion);
      toggle.removeEventListener("click", onToggle);
      items.forEach(({ video }, index) => {
        video.pause();
        video.removeEventListener("timeupdate", listeners[index]);
        video.removeAttribute("src");
        video.load();
      });
    },
    { once: true },
  );
  toggle.hidden = false;
  setPaused(paused);
}
