// The exhibit films (src/assets/exhibits/, written by scripts/encode-film.mjs):
// each exhibit's frames in order, and where the network's nodes are in every
// frame. Loaded by the Programs page and by Film.astro (films.js); only
// the frames a page plays are fetched.
import network from "../assets/exhibits/network.json";

const files = import.meta.glob("../assets/exhibits/*/*.avif", {
  eager: true,
  query: "?url",
  import: "default",
});

const maps = import.meta.glob("../assets/motion/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/**
 * One exhibit's frames, by its name ("rover", "mechanism", "print", …), and
 * the map of the motion between them (scripts/make-motion.mjs).
 */
const film = (kind) => ({
  frames: Object.keys(files)
    .filter((path) => path.includes(`/exhibits/${kind}/`))
    .sort()
    .map((path) => files[path]),
  motion: maps[`../assets/motion/${kind}.webp`],
});

export const films = {
  rover: film("rover"),
  network: { ...film("network"), labels: network },
  glove: film("glove"),
  workspace: film("workspace"),
  lab: film("lab"),
  // The services, each being done.
  software: film("software"),
  mechanism: film("mechanism"),
  robot: film("robot"),
  print: film("print"),
  line: film("line"),
};
