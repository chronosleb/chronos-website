# Font licences

The fonts in this folder are byte-identical copies of the WOFF2 files that
Google Fonts serves, self-hosted so the site makes no request to Google. They
are licensed under the
[SIL Open Font License, Version 1.1](https://openfontlicense.org/open-font-license-official-text/)
(OFL 1.1). Each file also carries its copyright notice and licence URL in its
`name` table.

| File                        | Font                                    | Copyright                                                                                                                          | Source                                                                              |
| --------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `space-grotesk-latin.woff2` | Space Grotesk v22, Latin subset         | Copyright 2020 The Space Grotesk Project Authors ([floriankarsten/space-grotesk](https://github.com/floriankarsten/space-grotesk)) | `https://fonts.gstatic.com/s/spacegrotesk/v22/V8mDoQDjQSkFtoMM3T6r8E7mPbF4Cw.woff2` |
| `dm-mono-400-latin.woff2`   | DM Mono v16 Regular (400), Latin subset | Copyright 2020 The DM Mono Project Authors ([googlefonts/dm-mono](https://github.com/googlefonts/dm-mono))                         | `https://fonts.gstatic.com/s/dmmono/v16/aFTU7PB1QTsUX8KYthqQBA.woff2`               |

The `@font-face` rules for these files are in [`src/styles/fonts.css`](../../styles/fonts.css).

## The redesigned homepage's fonts (feature/redesign)

These three come from the [Fontsource](https://fontsource.org) packages of the
Google Fonts originals (npm, version 5.3.1), cut to Latin and to the weights
and widths the redesign uses, with fontTools (`subset`, then
`varLib.instancer`). Their rules are in
[`src/styles/redesign/fonts.css`](../../styles/redesign/fonts.css).

| File                                  | Font                                                                            | Copyright                                                                                                                    | Source                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `bricolage-grotesque-latin.woff2`     | Bricolage Grotesque, variable: weight 600–800, optical size 12–96; Latin subset | Copyright 2022 The Bricolage Grotesque Project Authors ([ateliertriay/bricolage](https://github.com/ateliertriay/bricolage)) | `@fontsource-variable/bricolage-grotesque`, `bricolage-grotesque-latin-opsz-normal.woff2` |
| `bricolage-grotesque-800-latin.woff2` | Bricolage Grotesque, the same at weight 800 only (see below)                    | Copyright 2022 The Bricolage Grotesque Project Authors ([ateliertriay/bricolage](https://github.com/ateliertriay/bricolage)) | `@fontsource-variable/bricolage-grotesque`, `bricolage-grotesque-latin-opsz-normal.woff2` |
| `figtree-latin.woff2`                 | Figtree, variable: weight 400–800; Latin subset                                 | Copyright 2022 The Figtree Project Authors ([erikdkennedy/figtree](https://github.com/erikdkennedy/figtree))                 | `@fontsource-variable/figtree`, `figtree-latin-wght-normal.woff2`                         |

Their licence texts: [`OFL-BricolageGrotesque.txt`](OFL-BricolageGrotesque.txt)
and [`OFL-Figtree.txt`](OFL-Figtree.txt) (from the same packages).

The full licence texts are next to the fonts: [`OFL-SpaceGrotesk.txt`](OFL-SpaceGrotesk.txt)
(from floriankarsten/space-grotesk) and [`OFL-DMMono.txt`](OFL-DMMono.txt) (from
google/fonts, `ofl/dmmono`).

`bricolage-grotesque-800-latin.woff2` is made from the file above it, so that
pages don't have to fetch the lighter weights for their headlines:

```bash
fonttools varLib.instancer bricolage-grotesque-latin.woff2 wght=800 \
  -o bricolage-grotesque-800-latin.woff2
```
