// The Work page's pictures (src/assets/work/), by the file names that
// src/data/work.js gives.

/** @type {Record<string, import("astro").ImageMetadata>} */
const files = import.meta.glob("../../assets/work/*.{jpg,png}", {
  eager: true,
  import: "default",
});

/**
 * A picture, by its file name.
 * @param {string} file
 * @returns {import("astro").ImageMetadata}
 */
export function picture(file) {
  const found = files[`../../assets/work/${file}`];
  if (!found) throw new Error(`No picture src/assets/work/${file}`);
  return found;
}

/**
 * Whether a project has two pictures, both wide.
 * @param {{ pictures?: { file: string }[] }} project
 */
export function isWidePair({ pictures = [] }) {
  return (
    pictures.length === 2 &&
    pictures.every(({ file }) => {
      const { width, height } = picture(file);
      return width / height > 1.3;
    })
  );
}
