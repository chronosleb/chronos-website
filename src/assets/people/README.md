# Portraits

The People section of the homepage (`src/components/redesign/People.astro`)
and the team on Our story (`src/pages/about.astro`) show the people whose
portrait is here first; everyone else follows by name only, with no
placeholder, until their file is added (Rami, 2026-12-17).

- **Name:** the person's name in lower case with hyphens, as `slugOf` in
  `src/data/redesign.js` writes it: `razan-hmede.jpg`,
  `mohammad-el-hajj-hassan.webp`. JPEG, WebP, AVIF or PNG.
- **Shape:** portrait, 4:5 (for example 1600 × 2000). Other shapes are cropped
  to 4:5 from the centre.
- **Look:** shown in colour, so new portraits should match the set: chest up,
  faces the same size with the eyes on the same line, on the studio glow in
  the brand's colours (Lab midnight `#243b49` fading to Lab surface
  `#0d202c`), sRGB.
- The build makes the sizes the page needs; the originals can be large.

Their links (LinkedIn, GitHub) go in `PROFILES` in `src/data/redesign.js`, once
each person agrees to be linked.
