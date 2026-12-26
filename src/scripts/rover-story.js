// RoverStory.astro: starts the scroll-driven rover story. Its code and its
// pictures load only on the page that has it.

/** Start the rover story, or show the transcript if it can't load. */
export function startRoverStory() {
  const story = document.querySelector(".rover-narrative");
  if (!story) return;
  import("./rover-story-film.js").then(
    ({ RoverStoryFilm }) => new RoverStoryFilm(story),
    (error) => {
      // The same fallback the story uses when its pictures are missing.
      story.classList.remove("rover-is-loading");
      story.classList.add("rover-unavailable");
      story.querySelector(".story-fallback").hidden = false;
      story.style.height = "auto";
      console.error("Unable to load the rover story:", error);
    },
  );
}
