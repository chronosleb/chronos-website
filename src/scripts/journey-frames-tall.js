// The film for phones held upright: 9:16 frames. Loaded only where it's shown.
import { film } from "./journey-frames.js";

export default film(
  import.meta.glob("../assets/journey/tall/*.avif", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/journey/stills/tall-*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/motion/tall-*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
  import.meta.glob("../assets/small/tall-*/*.avif", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
  import.meta.glob("../assets/small/motion/tall-*.webp", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
);
