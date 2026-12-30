// The services, as the homepage's lab and the Services page show them (Rami,
// 2026-12-26: software, mechanics, electronics and 3D printing; automation and
// products belong to product incubation). `id` is the service's address on the
// page (/services/#<id>), `exhibit` the machine that shows it, `what` what it
// covers.
export const services = [
  {
    id: "software-development",
    name: "Software",
    exhibit: "software",
    note: "Web and mobile apps, internal tools, data and AI.",
    what: ["Web and mobile apps", "Internal tools", "Data and AI"],
  },
  {
    id: "mechanical-design",
    name: "Mechanics",
    exhibit: "mechanism",
    note: "Machines, jigs and mechanical parts, designed in CAD.",
    what: [
      "Machines and mechanical parts",
      "Jigs",
      "Automation for production lines",
    ],
  },
  {
    id: "electronics-robotics",
    name: "Electronics",
    exhibit: "robot",
    note: "Circuits, PCBs, firmware, sensors and robots, on seven soldering stations.",
    what: [
      "Circuits and PCBs",
      "Firmware and IoT devices",
      "Sensors and robots",
    ],
  },
  {
    id: "3d-printing",
    name: "3D printing",
    exhibit: "print",
    note: "Prototypes, spare parts and enclosures, on three printers.",
    what: ["Prototypes and models", "Spare parts", "Enclosures"],
  },
];
