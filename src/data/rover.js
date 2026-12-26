// The rover story's data (Program 01): what each part is, and the labels
// that point at parts while the story plays. Used by
// src/components/rover/RoverStory.astro and src/scripts/rover-story-film.js.

export const PART_COPY = {
  chassis: [
    "Chassis & structure",
    "A 3D-printed deck supports the mechanical and electronic assemblies.",
  ],
  bracket: [
    "Motor mounts",
    "Brackets printed with the chassis align the gearmotor shafts and carry loads into it.",
  ],
  support: [
    "Sensor support",
    "A printed mount on a small servo motor holds the distance sensor at the front of the platform.",
  ],
  motor: [
    "DC geared motors",
    "Four geared motors turn electrical energy into controlled wheel movement.",
  ],
  wheel: [
    "Four wheels & hubs",
    "Rubber treads provide contact with the ground; each hub seats on its own motor shaft.",
  ],
  battery: [
    "Battery pack",
    "A holder with three rechargeable cells supplies the platform through its power connections.",
  ],
  controller: [
    "Microcontroller",
    "An ESP32-style development board illustrates where the control program can run.",
  ],
  driver: [
    "Motor driver",
    "A two-channel driver turns low-power control signals into power for the four motors.",
  ],
  sensor: [
    "Distance sensor",
    "An ultrasonic sensor illustrates distance measurement as an input to a control system.",
  ],
  wiring: [
    "Wiring & connectors",
    "Individual leads connect power, control, motors, and sensing into one system.",
  ],
};

/**
 * The labels beside the rover, each with a line to its part.
 * start, end: the story progress while it shows. spot: where it stands, on
 * ground that stays empty all that time, as shares of the picture: left or
 * right is that edge of the label, top or bottom too.
 */
export const ANNOTATIONS = [
  {
    part: "chassis",
    start: 0.23,
    end: 0.34,
    name: "CHASSIS",
    detail: "STRUCTURAL DESIGN",
    spot: { right: 0.41, top: 0.77 },
  },
  {
    part: "motor",
    start: 0.37,
    end: 0.48,
    name: "DC MOTORS",
    detail: "MOTION",
    spot: { right: 0.41, top: 0.77 },
  },
  {
    part: "wheel",
    start: 0.51,
    end: 0.63,
    name: "WHEEL HUBS",
    detail: "AXLE ALIGNMENT",
    spot: { left: 0.69, top: 0.86 },
  },
  {
    part: "controller",
    start: 0.69,
    end: 0.78,
    name: "CONTROLLER",
    detail: "ELECTRONICS",
    spot: { left: 0.72, bottom: 0.17 },
  },
  {
    part: "sensor",
    start: 0.79,
    end: 0.85,
    name: "SENSORS",
    detail: "INPUT",
    spot: { right: 0.22, bottom: 0.26 },
  },
];
