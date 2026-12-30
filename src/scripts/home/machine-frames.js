// The lab's machines: each one's pictures, large and small, and the map of the
// motion between them. A script of its own, so the page's own stay light.
const urls = import.meta.glob(
  "../../assets/exhibits/{software,mechanism,robot,print,glove}/*.avif",
  { eager: true, query: "?url", import: "default" },
);
const little = import.meta.glob(
  "../../assets/small/{software,mechanism,robot,print,glove}/*.avif",
  { eager: true, query: "?url&no-inline", import: "default" },
);
const maps = import.meta.glob(
  "../../assets/motion/{software,mechanism,robot,print,glove}.webp",
  { eager: true, query: "?url", import: "default" },
);
const frames = (files, name) =>
  Object.keys(files)
    .filter((p) => p.includes(`/${name}/`))
    .sort()
    .map((p) => files[p]);
const littleMaps = import.meta.glob(
  "../../assets/small/motion/{software,mechanism,robot,print,glove}.webp",
  { eager: true, query: "?url&no-inline", import: "default" },
);
const motion = (maps, name) =>
  Object.entries(maps).find(([p]) => p.endsWith(`/${name}.webp`))?.[1];
/** A machine's film, by its name. */
export const film = (name) => ({
  frames: frames(urls, name),
  small: frames(little, name),
  motion: motion(maps, name),
  smallMotion: motion(littleMaps, name),
});
