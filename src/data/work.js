// The Work page's projects (src/pages/work.astro): our highlights, then the
// rest by field, with what we did and who it was for. Chosen and worded with
// Rami for his INJAZ application (2026-12-17); the source of each fact and
// the notes for Rami are in his application folder
// (~/repos/chronos/applications/injaz-2026-12/projects.json), from which
// to_site.py copies this file. A project's picture is src/assets/work/<id>.*.

/** The fields, in the page's order: a title and the word set in italics. */
export const WORK_GROUPS = [
  {
    id: "highlights",
    title: "Highlights",
    em: "Highlights",
  },
  {
    id: "products",
    title: "Products and ventures",
    em: "ventures",
  },
  {
    id: "robotics",
    title: "Robotics and autonomy",
    em: "autonomy",
  },
  {
    id: "vision",
    title: "Vision and AI",
    em: "AI",
  },
];

/** The projects. `order` sorts a field's projects, strongest first. */
export const WORK = [
  {
    id: "pre-university",
    group: "highlights",
    label: "STEM program · Grades 11–12",
    title: "Pre-University Program",
    card: "Two months of weekends building one robotics project in small teams.",
    summary:
      "A two-month weekend program in which students, in teams of up to three, design, build and test one project combining programming, engineering design, 3D design and printing, electronics, AI and robotics.",
    part: "The program, its project and its sessions, taught in our lab.",
    for: "Grade 11 and 12 students choosing a university major.",
    proofLabel: "Status",
    proof: "Starts in late December 2026; sign-ups are open.",
    imageFit: "cover",
    imageBg: "night",
    link: {
      href: "https://chronosleb.com/programs/pre-university/",
      text: "The program",
    },
    order: 2,
  },
  {
    // Named Ishara until 2026-12-24, in the INJAZ application too.
    id: "e-shara",
    group: "highlights",
    label: "Product development · Inclusion",
    title: "E-Shara, a glove that translates Lebanese Sign Language",
    card: "A wearable glove that translates Lebanese Sign Language.",
    summary:
      "A wearable glove that reads the hand’s movements and translates Lebanese Sign Language. It began as a university capstone and is now developed in our lab.",
    part: "The product’s development, for Lebanese Sign Language.",
    for: "Deaf and hard-of-hearing people in Lebanon, and those around them who don’t sign.",
    proofLabel: "Status",
    proof: "Working prototype.",
    imageFit: "cover",
    imageBg: "night",
    link: {
      href: "https://chronosleb.com/projects/e-shara/",
      text: "The project",
    },
    order: 1,
  },
  {
    id: "landmine-robot",
    group: "highlights",
    label: "Robotics · Public safety",
    title: "Autonomous landmine detection and extraction robot",
    card: "A demining rover that maps, drives itself and finds mines.",
    summary:
      "A tracked rover with a six-axis arm that maps its surroundings, drives itself and detects landmines.",
    part: "All the software: mapping, autonomous navigation, mine detection and control of the arm.",
    for: "Internal project: a Chronos prototype.",
    proofLabel: "Proof",
    proof: "Field-tested with dummy mines.",
    imageFit: "cover",
    imageBg: "night",
    order: 3,
  },
  {
    id: "pid-light-tracker",
    group: "robotics",
    label: "Robotics · Control",
    title: "Self-aiming two-axis light tracker",
    card: "A robot that turns to follow a light source on two axes.",
    summary:
      "A two-axis robot that senses where light is coming from and turns to face it, with each axis tuned separately for steady tracking.",
    part: "Software and system design.",
    for: "A private client; details confidential.",
    proofLabel: "Proof",
    proof: "Built and working, with CAD and a circuit simulation.",
    imageFit: "cover",
    imageBg: "night",
    order: 4,
  },
  {
    id: "rotor-fault-recovery",
    group: "robotics",
    label: "Drones · Safety",
    title: "Fail-safe flight software for drones that lose a rotor",
    card: "Detects a failing drone rotor in milliseconds and keeps flying.",
    summary:
      "Software that tracks how well each of a drone’s rotors still works, detects a failing one within tens of milliseconds and keeps the drone flying, even after it loses a rotor completely.",
    part: "The detection and recovery algorithms, a simulator, the tests and a technical paper.",
    for: "Internal project: a Chronos prototype.",
    proofLabel: "Proof",
    proof:
      "In simulation: 200 of 200 faults detected (median 30 ms) and 56 of 56 complete rotor losses recovered.",
    imageFit: "cover",
    imageBg: "night",
    order: 1,
  },
  {
    id: "fpv-drone",
    group: "highlights",
    label: "Drones · Hardware",
    title: "Custom-built drone, flight-tested under GPS jamming",
    card: "A drone designed, built and tuned from first principles.",
    summary:
      "A 5-inch carbon-fibre drone, with its motors, propellers and battery sized from thrust, weight and current calculations, and its flight control tuned for stable flight, GPS hold and return-to-home.",
    part: "Design, build, tuning and flight testing.",
    for: "Internal project: a Chronos prototype.",
    proofLabel: "Proof",
    proof:
      "Built and flown; GPS, radio link and flight tested, including under GPS jamming.",
    imageFit: "cover",
    imageBg: "night",
    order: 5,
  },
  {
    id: "imu-bench",
    group: "robotics",
    label: "Open source · Sensors",
    title: "Open-source testing and calibration platform for motion sensors",
    card: "An open-source tool: plug in a motion sensor and see it in 3D, live.",
    summary:
      "A real-time workbench for motion sensors: connect one and see it move as a live 3D model, with its signals, noise and calibration measured.",
    part: "All of it: sensor drivers, motion tracking, analysis, the 3D dashboard and the tests.",
    for: "Engineers, students and makers who work with motion sensors.",
    proofLabel: "Proof",
    proof:
      "Published open source under the MIT licence. Streams a real sensor’s data 1,000 times a second; verified on real hardware and in flight simulation.",
    imageFit: "cover",
    imageBg: "night",
    link: {
      href: "https://github.com/chronosleb/universal-imu-control-dashboard",
      text: "The code",
    },
    order: 2,
  },
  {
    id: "star-tracker",
    group: "robotics",
    label: "Astronomy · Product design",
    title: "Precision star tracker for night-sky photography",
    card: "A 3D-printed mount that lets a camera follow the stars.",
    summary:
      "A 3D-printed camera mount that turns with the sky, so long exposures of the stars stay sharp, with its motion timed from the mechanism’s exact geometry.",
    part: "The mechanism, the electronics and software, the error models and the printable parts.",
    for: "A private client; details confidential.",
    proofLabel: "Status",
    proof:
      "Designed and verified in software, with 110 automated tests; not built yet.",
    imageFit: "cover",
    imageBg: "night",
    order: 3,
  },
  {
    id: "emotion-recognition-autism",
    group: "highlights",
    label: "Assistive technology · AI",
    title: "Assistive emotion recognition for children with autism",
    card: "A real-time tool that reads facial expressions to support children with autism.",
    summary:
      "A real-time emotion-recognition tool that helps children with autism, and the people around them, read facial expressions. It runs on a small device beside the camera, with no cloud.",
    part: "The recognition software, and its training data, combined and cleaned from several public datasets.",
    for: "A private client; details confidential.",
    proofLabel: "Result",
    proof:
      "About 92% development accuracy; the prototype and concept were acquired after a Gulf-region competition.",
    imageFit: "cover",
    imageBg: "night",
    order: 4,
  },
  {
    id: "thermal-super-resolution",
    group: "vision",
    label: "Computer vision · Edge AI",
    title: "Real-time AI enhancement for low-cost thermal cameras",
    card: "Makes a low-cost thermal camera’s video sharper, in real time.",
    summary:
      "A small neural network that upscales low-resolution thermal video in real time, so a cheap thermal camera on a drone or robot can do more of the work of an expensive one.",
    part: "The AI model, its training and running it on board.",
    for: "A private client; details confidential.",
    proofLabel: "Proof",
    proof:
      "Doubles the resolution in real time: 20–30 frames a second on board a drone.",
    imageFit: "cover",
    imageBg: "night",
    order: 2,
  },
  {
    id: "aerial-super-resolution",
    group: "vision",
    label: "Computer vision · Mapping",
    title: "AI that sharpens satellite and drone imagery",
    card: "Sharper drone and satellite images, live or across whole maps.",
    summary:
      "An AI tool that enlarges drone and satellite images up to four times, for photos, whole map mosaics, video and live cameras, checked against real aircraft photos of the same ground.",
    part: "The benchmark, the training and the tool.",
    for: "A private client; details confidential.",
    proofLabel: "Proof",
    proof:
      "On 65 real satellite tiles at 20 cm, it loses 43% less real detail than standard upscaling; live video runs at about 18 frames a second.",
    imageFit: "cover",
    imageBg: "night",
    order: 1,
  },
  {
    id: "road-speed-audit",
    group: "highlights",
    label: "Road safety · Computer vision",
    title: "Road-safety speed monitoring for municipalities",
    card: "Measures vehicle speeds on a road from one fixed camera.",
    summary:
      "A tool that measures vehicle speeds on a road from one fixed camera and reports what a municipality needs: average and 85th-percentile speeds and the share of drivers over the limit, each with its uncertainty.",
    part: "The measurement software, a road-scene simulator to test it against exact speeds, and thirteen experiments.",
    for: "A private client; details confidential.",
    proofLabel: "Proof",
    proof:
      "95% of speed errors within 1.0 km/h on simulated video; not yet checked against radar on a real road.",
    imageFit: "cover",
    imageBg: "night",
    order: 6,
  },
  {
    id: "chronos-website",
    group: "products",
    label: "Web · Interactive 3D",
    title: "The Chronos website, an interactive 3D showcase",
    card: "Our own site, with real 3D exhibits and a scroll-driven rover.",
    summary:
      "Our website: real-time 3D exhibits, films that play as you scroll, and a 3D rover you scroll through that explains its own parts.",
    part: "Design, 3D models, films and code.",
    for: "Students, partners and clients getting to know Chronos.",
    proofLabel: "Proof",
    proof: "Live at chronosleb.com.",
    imageFit: "cover",
    imageBg: "night",
    link: {
      href: "https://chronosleb.com",
      text: "chronosleb.com",
    },
    order: 1,
  },
  {
    id: "easypid",
    group: "products",
    label: "Open source · Control",
    title: "easyPID, open-source control software for learners and makers",
    card: "An open-source control library that shows what each part of the controller does.",
    summary:
      "A controller library for electronics projects, with independent loops, protection against windup, filtering and optional automatic tuning. It shows what each part of the controller contributes, so learners can see why a system settles or doesn’t.",
    part: "The library, its examples and its documentation.",
    for: "Makers, students and our own projects.",
    proofLabel: "Proof",
    proof:
      "Published open source under the MIT licence, in the Arduino Library Manager.",
    imageFit: "cover",
    imageBg: "night",
    order: 2,
  },
];

/** Our members' own record, from before and alongside Chronos, newest first. */
export const RECORD = [
  {
    when: "2026",
    where: "CodewithSerah bootcamp and LAU Byblos",
    what: "Sessions on Git and GitHub and on “The Long Way into AI”, then a hands-on Git workshop for the LAU Byblos Software Engineering Club.",
  },
  {
    when: "2025",
    where: "GDG DevFest Tripoli",
    what: "A talk on running multimodal AI assistants on small hardware.",
  },
  {
    when: "2021–2024",
    where: "NASA Space Apps Beirut",
    what: "Lead technical organiser and mentor: ran technical bootcamps on NASA data for 250–400 participants a year, and mentored teams that reached the global top 10 six times.",
  },
  {
    when: "2021–2024",
    where: "National Physics Day",
    what: "Founded and led it across four universities: UOB, LAU, AUB and LU.",
  },
  {
    when: "2023",
    where: "World Robot Olympiad Lebanon",
    what: "Second place in Future Engineers, among more than 95 teams, with a self-driving car built in 20 days.",
  },
];
