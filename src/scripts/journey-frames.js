// Sorts the film's files (src/assets/journey/, written by
// scripts/encode-film.mjs) into the five shots. A frame is named
// "<shot number>-<shot>-<frame>.avif", a still "<aspect>-<shot number>-<shot>.webp".
// `small` has the shots the homepage plays in a small size too
// (src/assets/small/<aspect>-<shot number>/, scripts/make-small-film.mjs), and
// `smallMotion` their lighter motion maps (src/assets/small/motion/).
// `motion` has each shot's motion map ("<aspect>-<shot number>.webp", written
// by scripts/make-motion.mjs), for the redesigned film.
const SHOTS = 5;
const name = (path) => path.slice(path.lastIndexOf("/") + 1);

export function film(frames, stills, motion, little, littleMotion) {
  const shots = Array.from({ length: SHOTS }, () => []);
  for (const path of Object.keys(frames).sort())
    shots[Number(name(path)[0])]?.push(frames[path]);
  const small = Array.from({ length: SHOTS }, () => []);
  for (const path of Object.keys(little).sort())
    small[Number(/-(\d)\/\d+\.avif$/.exec(path)?.[1])]?.push(little[path]);
  return {
    frames: shots,
    small: small.map((files) => (files.length ? files : undefined)),
    smallMotion: Object.fromEntries(
      Object.entries(littleMotion).map(([path, url]) => [
        /-(\d)\.webp$/.exec(path)?.[1],
        url,
      ]),
    ),
    motion: Object.keys(motion)
      .sort()
      .map((path) => motion[path]),
    stills: Object.keys(stills)
      .sort()
      .map((path) => stills[path]),
  };
}
