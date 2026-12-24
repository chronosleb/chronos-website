// The exhibit films outside the Programs page (src/components/lab/Film.astro):
// the glove on Projects and Sign Language, the model of the lab on The space.
// Each is a subject rendered ahead of time in Blender (chronos-journey-blender/
// film/shots/exhibit_*.py) and played by exhibit-film.js: the still in the
// page first, then, on a large screen with motion allowed, the film, which
// runs start to finish as the exhibit crosses the screen.

const LARGE = matchMedia(
  "(min-width: 901px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)",
);

export function startFilms() {
  const holders = [...document.querySelectorAll("[data-film]")];
  if (!holders.length) return;
  Promise.all([
    import("./exhibit-film.js"),
    import("./exhibit-frames.js"),
  ]).then(
    ([{ ExhibitFilm }, { films }]) => {
      const playing = holders.map((holder) => {
        const kind = holder.dataset.film;
        return { holder, film: new ExhibitFilm(holder, kind, films[kind]) };
      });
      let queued = 0;
      // 1 as the exhibit enters at the bottom of the screen, -1 as it leaves
      // at the top: the film plays from its first frame to its last.
      const update = () => {
        queued = 0;
        const half = innerHeight / 2;
        for (const { holder, film } of playing) {
          const box = holder.getBoundingClientRect();
          const middle = box.top + box.height / 2;
          const distance = (middle - half) / (half + box.height / 2);
          film.setProgress(Math.max(-1, Math.min(1, distance)), LARGE.matches);
        }
      };
      const request = () => (queued ||= requestAnimationFrame(update));
      addEventListener("scroll", request, { passive: true });
      addEventListener("resize", request);
      LARGE.addEventListener("change", request);
      update();
    },
    (error) => console.error("Unable to load the exhibit films:", error),
  );
}
