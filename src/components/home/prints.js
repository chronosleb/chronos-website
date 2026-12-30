// The opening's picture (Opening.astro), printed in the brand's two inks, red and
// slate: a print of its own for a tall phone, for the other upright screens and
// for wide ones. The page's head asks for it before anything else
// (RedesignLayout.astro).
import phone from "../../assets/home/table-phone.webp?url";
import short from "../../assets/home/table-short.webp?url";
import wide from "../../assets/home/table-wide-2120.webp?url";
import wider from "../../assets/home/table-wide-3180.webp?url";

const TALL = "(max-aspect-ratio: 49/100)",
  UPRIGHT = "(max-width: 760px) or (max-aspect-ratio: 4/5)";

/** The upright prints, in the order a browser has to try them. */
export const SOURCES = [
  { media: TALL, srcset: phone },
  // The older way to write "or", which every browser reads.
  { media: UPRIGHT.replace(" or ", ", "), srcset: short },
];
/** The wide one; `sizes`: how wide home.css draws it. */
export const WIDE = {
  src: wide,
  srcset: `${wide} 2120w, ${wider} 3180w`,
  sizes: "max(100vw, min(147.3vw, 256vh - 184px))",
};
/** The same three for the page's head, each only where it's the one shown. */
export const PRELOADS = [
  { media: TALL, href: phone },
  { media: `(${UPRIGHT}) and (not ${TALL})`, href: short },
  {
    media: `not (${UPRIGHT})`,
    href: wide,
    imagesrcset: WIDE.srcset,
    imagesizes: WIDE.sizes,
  },
];
