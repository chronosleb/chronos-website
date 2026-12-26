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

/** Labels on the model: [part, start, end (story progress), name, detail]. */
export const ANNOTATIONS = [
  ["chassis", 0.23, 0.34, "CHASSIS", "STRUCTURAL DESIGN"],
  ["motor", 0.37, 0.48, "DC MOTORS", "MOTION"],
  ["wheel", 0.51, 0.63, "WHEEL HUBS", "AXLE ALIGNMENT"],
  ["controller", 0.69, 0.78, "CONTROLLER", "ELECTRONICS"],
  ["sensor", 0.79, 0.85, "SENSORS", "INPUT"],
];
