// The three projects' films (Choices.astro): fetched as they near, played while
// they're on screen. The visitor can stop them; with reduced motion or data
// saver the still stays until they press Play.
import { still } from "../home/shots.js";
import { watchVisibility } from "../visibility.js";

export function startFilms() {
  const el = document.querySelector(".hs-choices");
  const films = [...el.querySelectorAll("video")];
  const button = el.querySelector("button");
  let seen = false;
  let plays = !still;
  const update = () => {
    button.textContent = plays ? "Pause the films" : "Play the films";
    for (const film of films) {
      if (!plays || !seen || document.hidden) {
        film.pause();
        continue;
      }
      film.src ||= film.dataset.src;
      // A browser that won't start them by itself: the still, and Play.
      film.play().catch((error) => {
        if (error.name !== "NotAllowedError" || !plays) return;
        plays = false;
        update();
      });
    }
  };
  button.hidden = false;
  button.addEventListener("click", () => {
    plays = !plays;
    update();
  });
  watchVisibility(el, { rootMargin: "20% 0px" }, (visible) => {
    seen = visible;
    update();
  });
  document.addEventListener("visibilitychange", update);
  update();
}
