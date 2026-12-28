// The film for landscape screens: 16:9 frames. Loaded only where it's shown.
import { film } from "./journey-frames.js";

export default film(
  import.meta.glob("../assets/journey/wide/*.avif", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/journey/stills/wide-*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/motion/wide-*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/small/wide-*/*.avif", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
  import.meta.glob("../assets/small/motion/wide-*.webp", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
);
