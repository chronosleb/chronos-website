// The words of the high school program's page (/programs/pre-university/), as
// short as they can be. Its facts (dates, price, place) are in programs.js, its
// ten sessions in full in pre-university-curriculum.js: these lines say the same
// in one sentence each.
import { journey } from "./curriculum-journey.js";
import { programs } from "./programs.js";

const program = programs[0];

/** What one needs to know first. `once`: gone when the group's last day is over. */
export const FACTS = [
  ["Who", `${program.aud}, no experience needed`],
  ["When", "27 Dec to 17 Jan, from 12 pm", "Ask us about the next group"],
  ["Price", "$200 for the ten sessions"],
  ["Team", program.team],
  ["Where", program.place.replace(", Beirut", "")],
];

/**
 * The rover comes apart as a drawing and is put together again, in five steps:
 * where each begins on the way (0 to 1), its title and its line. (Raghad's
 * story: Imagine it, Build it, Make it move, Give it intelligence.)
 */
export const STEPS = [
  [
    0.08,
    "Imagine it.",
    "It starts as a drawing. You design the parts on a computer.",
  ],
  [0.21, "Build it.", "You 3D print the chassis that you designed."],
  [
    0.36,
    "Make it move.",
    "You mount the motors and the wheels, and program them to drive.",
  ],
  [
    0.65,
    "Give it intelligence.",
    "You wire the controller and the sensors. Your code decides what happens next.",
  ],
  [0.86, "One complete project.", "Designed, built and tested by your team."],
];

const LINES = [
  [
    "Programming",
    "You learn the basics of C++: variables, conditions, loops and functions.",
  ],
  ["Design", "You design your rover’s chassis and its mounts in CAD."],
  [
    "3D printing",
    "You prepare your design for the printer, choose the settings and print it.",
  ],
  [
    "Electronics",
    "You learn what batteries, motors, controllers and resistors do, on a breadboard.",
  ],
  [
    "Driving",
    "You program your rover to go forward, reverse and turn, and drive it yourself.",
  ],
  [
    "Assembly",
    "You solder, wire and put the drive system together, then test how it moves.",
  ],
  ["Sensors", "You learn how sensors work, and your team chooses its project."],
  [
    "Your project",
    "You calibrate the sensors, then test and tune until your rover does its job.",
  ],
  [
    "Phone control",
    "You build a simple app or dashboard and connect your rover to it.",
  ],
  [
    "Showcase",
    "You test everything, show your rover and compete with the other teams.",
  ],
];

/** The days of the group, in order: "Sun 27, Mon 28 and Wed 30 December 2026; …". */
const DAYS = program.sessionDays.split("; ").flatMap((month) => {
  const name = /** @type {string} */ (month.match(/(December|January)/)?.[1]);
  return [...month.matchAll(/([A-Z][a-z]{2}) (\d+)/g)].map(
    ([, day, date]) => `${day} ${date} ${name}`,
  );
});

/** The ten sessions: the day, the name, one sentence, and what the film shows. */
export const SESSIONS = LINES.map(([name, line], i) => ({
  n: String(i + 1).padStart(2, "0"),
  day: DAYS[i],
  name,
  line,
  phases: journey[i].phases,
}));

/** The three projects a team chooses from. */
export const CHOICES = [
  [
    "line",
    "Follow a line",
    "It reads the floor with infrared sensors and stays on the track.",
  ],
  [
    "avoid",
    "Avoid obstacles",
    "It measures distances with ultrasound and finds a free way.",
  ],
  [
    "env",
    "Measure the air",
    "It reads temperature, humidity, gas and light, and sends the readings to a phone.",
  ],
];

export const ENDS = program.ends;
export const SIGN_UP = program.signup;
