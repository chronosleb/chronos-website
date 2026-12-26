// The rover story's pictures (src/assets/rover-story/, written by
// rover-blender/story/encode.mjs): the story, the turntable that follows it,
// and where the rover and its labelled parts are in each one.
import places from "../assets/rover-story/places.json";

const files = import.meta.glob("../assets/rover-story/*/*.avif", {
  eager: true,
  query: "?url",
  import: "default",
});
const maps = import.meta.glob("../assets/motion/rover-*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const pictures = (folder) =>
  Object.keys(files)
    .filter((path) => path.includes(`/${folder}/`))
    .sort()
    .map((path) => files[path]);

const turn = pictures("turn");
export const story = {
  frames: pictures("story"),
  motion: maps["../assets/motion/rover-story.webp"],
};
// The first picture again at the end, so the last one leads back to it.
export const turntable = {
  frames: [...turn, turn[0]],
  motion: maps["../assets/motion/rover-turn.webp"],
};
export { places };
