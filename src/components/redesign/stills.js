// The stills the redesigned homepage shows: one per exhibit (rover, glove,
// mechanism, print, …) and one per film chapter, wide and tall
// ("wide-0-departure" … "tall-4-society"). Their URLs carry a content hash.
const files = {
  ...import.meta.glob("../../assets/exhibits/stills/*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  ...import.meta.glob("../../assets/journey/stills/*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
};

/** A still's URL by its name, such as "rover" or "wide-3-production". */
export function still(name) {
  const found = Object.keys(files).find((path) =>
    path.endsWith(`/${name}.webp`),
  );
  if (!found) throw new Error(`No still named ${name}`);
  return files[found];
}

const SHOTS = [
  "departure",
  "consumption",
  "commitment",
  "production",
  "society",
];

/** The still of a film chapter (0–4), "wide" or "tall". */
export const chapterStill = (i, shape = "wide") =>
  still(`${shape}-${i}-${SHOTS[i]}`);
