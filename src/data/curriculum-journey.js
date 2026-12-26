// Visual explanations only. The supplied curriculum stays in its own data file.
// Every rendered stage uses the lab's own rover: its printed parts in their
// real shape, with the top cover.
export const journey = [
  {
    caption:
      "A digital model of the same rover beside illustrative C++. Programming gives its hardware a set of instructions.",
    phases: [
      "Variables store values",
      "Conditions choose an action",
      "Loops repeat instructions",
      "Functions organise behaviour",
    ],
  },
  {
    caption:
      "The actual chassis geometry: from engineering edges and mounting holes to a solid design. Dimensions are taken from the model.",
    phases: [
      "Inspect the chassis envelope",
      "Locate component mounting holes",
      "Resolve the design in three dimensions",
      "Review the solid chassis",
    ],
  },
  {
    caption:
      "An illustrative FDM print of the rover’s own chassis, deck down on the bed. Its motor brackets are part of the print.",
    phases: [
      "Begin at the first layer",
      "Build the component layer by layer",
      "Follow the fabrication path",
      "Review the completed component",
    ],
  },
  {
    caption:
      "Follow the highlighted battery, controller, motor driver and wiring, without the top cover. The upper plate lifts to show the battery under it.",
    phases: [
      "Battery: supplies electrical power",
      "Controller: executes the program",
      "Motor driver: switches power to motors",
      "Wiring: connects power and control",
    ],
  },
  {
    caption:
      "Illustrative drive commands on the four-wheel platform. Wheel directions change for reverse and differential turning.",
    phases: ["Forward", "Reverse", "Differential turn", "Lower drive speed"],
  },
  {
    caption:
      "The chassis comes down onto the motors, then the screws and wheels follow. The motor brackets are part of the printed chassis. Scroll back to take the drive system apart again.",
    phases: [
      "Inspect the separated drive components",
      "Seat the chassis on the motors",
      "Fasten the motors to their brackets",
      "Seat the wheels on the motor shafts",
    ],
  },
  {
    caption:
      "The fitted ultrasonic sensor and its wiring, with illustrative sound waves. Line and environmental sensing need the additional sensors described in the application tracks.",
    phases: [
      "Locate the ultrasonic sensor",
      "Follow its connection to the controller",
      "Illustrate a distance reading",
      "Choose an application to develop",
    ],
  },
  {
    caption:
      "An illustrative obstacle-avoidance decision: read distance, evaluate the condition, then stop before the obstacle.",
    phases: [
      "Read distance",
      "Compare with a chosen threshold",
      "Stop the drive command",
      "Test and tune the response",
    ],
  },
  {
    caption:
      "A conceptual mobile control interface alongside the same rover. This demonstration is not a connection to real hardware.",
    phases: [
      "Prepare a drive command",
      "Send a command",
      "Monitor the rover state",
      "Review the control interface",
    ],
  },
  {
    caption:
      "The complete Chronos educational rover, shown as an illustrative project platform.",
    phases: [
      "Mechanical structure",
      "Integrated electronics",
      "Sensing and control",
      "A complete smart-rover platform",
    ],
  },
];
