// The names that point at the rover's parts while it's put together
// (components/program/Build.astro, scripts/program/build.js).

/**
 * The labels beside the rover, each with a line to its part.
 * start, end: where on the way it shows. spot: where it stands, on ground that
 * stays empty all that time, as shares of the picture: left or right is that
 * edge of the label, top or bottom too.
 */
export const ANNOTATIONS = [
  {
    part: "chassis",
    start: 0.23,
    end: 0.34,
    name: "Chassis",
    spot: { right: 0.41, top: 0.77 },
  },
  {
    part: "motor",
    start: 0.37,
    end: 0.48,
    name: "Motors",
    spot: { right: 0.41, top: 0.77 },
  },
  {
    part: "wheel",
    start: 0.51,
    end: 0.63,
    name: "Wheels",
    spot: { left: 0.69, top: 0.86 },
  },
  {
    part: "controller",
    start: 0.69,
    end: 0.78,
    name: "Controller",
    spot: { left: 0.72, bottom: 0.17 },
  },
  {
    part: "sensor",
    start: 0.79,
    end: 0.85,
    name: "Sensors",
    spot: { right: 0.22, bottom: 0.26 },
  },
];
