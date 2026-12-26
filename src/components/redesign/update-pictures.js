// The pictures of the Updates page's cards (src/assets/updates/), by the name
// updates.js gives them. A card without its picture stops the build.
/** @type {Record<string, { default: import("astro").ImageMetadata }>} */
const files = import.meta.glob("../../assets/updates/*.webp", { eager: true });

const pictures = new Map(
  Object.entries(files).map(([file, image]) => [
    file.replace(/^.*\/|\.webp$/g, ""),
    image.default,
  ]),
);

/** @param {string} name */
export function updatePicture(name) {
  const picture = pictures.get(name);
  if (!picture) throw new Error(`No picture src/assets/updates/${name}.webp`);
  return picture;
}
