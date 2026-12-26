// A film about Chronos on its own page: its still with one large play button,
// until it's pressed. Then the browser's own controls take over (without
// JavaScript they're there from the start). Nothing of the film loads before.
export function startPostFilm() {
  const video = document.querySelector(".post-film");
  const button = document.querySelector(".post-play");
  if (!video || !button) return;
  video.controls = false;
  button.hidden = false;
  button.addEventListener("click", () => {
    button.hidden = true;
    video.controls = true;
    video.focus();
    // If the browser refuses to start it, its controls are there.
    video.play().catch(() => {});
  });
}
