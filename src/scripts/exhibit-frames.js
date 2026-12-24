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

/** The frames of one exhibit, by its name ("rover", "mechanism", "print", …). */
const frames = (kind) =>
  Object.keys(files)
    .filter((path) => path.includes(`/exhibits/${kind}/`))
    .sort()
    .map((path) => files[path]);

export const films = {
  rover: { frames: frames("rover") },
  network: { frames: frames("network"), labels: network },
  glove: { frames: frames("glove") },
  workspace: { frames: frames("workspace") },
  lab: { frames: frames("lab") },
  // The services, each being done.
  software: { frames: frames("software") },
  mechanism: { frames: frames("mechanism") },
  robot: { frames: frames("robot") },
  print: { frames: frames("print") },
  line: { frames: frames("line") },
};
