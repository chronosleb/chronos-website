// Exact 10-session outline supplied by Chronos. Learning sessions only:
// no calendar weeks, durations, prices or additional outcomes are inferred.
export const sessions = [
  {
    n: "01",
    title: "Introduction to Programming: C++",
    topics: [
      "Variables and data types",
      "Conditional statements and decision-making",
      "Loops and iteration",
      "Functions and basic program structure",
    ],
    purpose:
      "Students are introduced to the fundamental programming concepts needed for subsequent rover development.",
    stage: "Programming",
    visual: "code",
  },
  {
    n: "02",
    title: "Chassis Design: CAD",
    topics: [
      "Introduction to the modular rover project and its applications",
      "CAD fundamentals and modeling workflow",
      "Designing the rover chassis and component mounts",
    ],
    purpose:
      "Students learn how mechanical designs are created digitally and begin designing the physical structure of their rover.",
    stage: "CAD",
    visual: "cad",
  },
  {
    n: "03",
    title: "Chassis Fabrication: 3D Printing",
    topics: [
      "Fundamentals of FDM 3D printing",
      "Slicing and essential print settings",
      "Preparing and printing a designed component",
    ],
    purpose:
      "Students turn a digital design into a physical component using additive manufacturing.",
    stage: "3D printing",
    visual: "printing",
  },
  {
    n: "04",
    title: "Electronics Foundations",
    topics: [
      "Voltage, current, resistance, and electrical power",
      "Batteries and basic electrical circuits",
      "Motors, controllers, wires, and resistors",
      "Breadboard fundamentals and rover electronics overview",
    ],
    purpose:
      "Students learn the fundamentals of the electrical components and circuits used in their rover.",
    stage: "Electronics",
    visual: "circuit",
  },
  {
    n: "05",
    title: "Programming the Drive System",
    topics: [
      "Writing forward, reverse, and turning functions",
      "Motor speed control",
      "Teleoperation and manual rover control",
    ],
    purpose:
      "Students program the rover's movement and basic control functions.",
    stage: "Motion",
    visual: "motion",
  },
  {
    n: "06",
    title: "Assembly and Motion Testing",
    topics: [
      "Motor operation and connections",
      "Wiring and soldering techniques",
      "Assembling and testing the rover drive system",
    ],
    purpose:
      "Students integrate the mechanical and electrical components and test the rover's movement.",
    stage: "Assembly",
    visual: "assembly",
  },
  {
    n: "07",
    title: "Sensors and Application Selection",
    topics: [
      "Analog and digital sensors",
      "Introduction to I²C and SPI communication",
      "State-machine fundamentals",
      "Selecting an application and integrating its sensors",
    ],
    purpose:
      "Students learn how sensors work and select the specific application their rover will perform.",
    stage: "Sensors",
    visual: "sensors",
  },
  {
    n: "08",
    title: "Application Development I",
    topics: [
      "Sensor calibration",
      "Application-specific testing",
      "Tuning sensor readings and rover behavior",
    ],
    purpose:
      "Students develop and refine their selected rover application using real sensor readings.",
    stage: "Applications",
    visual: "calibration",
  },
  {
    n: "09",
    title: "Application Development II: Mobile Interface",
    topics: [
      "Building a simple mobile control and monitoring application",
      "Using a no-code/AI-assisted app builder or an IoT dashboard",
      "Connecting the rover to the interface",
    ],
    purpose:
      "Students connect their physical rover to a digital interface for control or monitoring.",
    stage: "Mobile interface",
    visual: "interface",
  },
  {
    n: "10",
    title: "System Testing and Showcase",
    topics: [
      "Testing the mobile application or dashboard",
      "End-to-end testing of the rover and selected application",
      "Demonstration and competition",
    ],
    purpose:
      "Students test their complete rover system and demonstrate their work.",
    stage: "Showcase",
    visual: "showcase",
  },
];

export const applicationTracks = [
  {
    n: "A",
    title: "Line Following",
    sensors: "IR reflectance sensor array.",
    application: "The rover detects a track and follows a marked line.",
  },
  {
    n: "B",
    title: "Obstacle Avoidance",
    sensors: "Ultrasonic sensing.",
    application:
      "The rover detects obstacles and selects a collision-free route.",
  },
  {
    n: "C",
    title: "Environmental Monitoring",
    sensors: "Temperature, humidity, gas, and light sensors.",
    application:
      "The rover measures environmental conditions and records readings in CSV format or sends them to a phone or dashboard.",
  },
];
