// The Work page (src/pages/work.astro): the company profile that Chronos
// sends to partners, as a web page. The projects, their order, words and
// pictures are the profile's own. This file and src/assets/work/ are written
// by to_site.py in Rami's application folder
// (~/chronos/applications/injaz-2026-12/.source/), from the profile's sources: change
// them there. A picture's `look` says how its frame holds it (.work-vis in
// redesign.css).

/** What Chronos brings, each leading to the work that shows it. */
export const AREAS_LEAD =
  "Chronos is a Lebanese engineering lab and startup incubator in Beirut, with a social purpose: accumulating time and effort into a productive society.";
export const AREAS = [
  {
    title: "STEM, AI and digital skills",
    text: "Hands-on robotics, electronics and AI content, from school to university.",
    href: "#pre-university",
  },
  {
    title: "Training and facilitation",
    text: "Workshops, bootcamps, lab sessions and mentoring for students.",
    href: "#record",
  },
  {
    title: "Programs and curriculum",
    text: "Hands-on programs built around one real project, like our Pre-University Program.",
    href: "/programs/pre-university/",
  },
  {
    title: "Web and app development",
    text: "Web apps, dashboards and interactive tools, like our live sensor bench, our website and the systems our members have built.",
    href: "#members-software",
  },
  {
    title: "Entrepreneurship, through making",
    text: "Taking teams from an idea to a prototype, as our incubator does.",
    href: "#e-shara",
  },
  {
    title: "Interactive and visual learning",
    text: "3D models, simulations and renders, like the exhibits on our website.",
    href: "#chronos-website",
  },
];

/** The groups, in the page's order. */
export const WORK_GROUPS = [
  {
    id: "highlights",
    title: "Highlights",
  },
  {
    id: "robotics",
    title: "Robotics and autonomy",
  },
  {
    id: "vision",
    title: "Vision, AI and products",
  },
  {
    id: "members-software",
    title: "Software by our members",
    note: "Our team members’ own work, from before and alongside Chronos: the software experience they bring to our work.",
  },
];

/**
 * The projects, in the page's order.
 * @type {{ id: string, group: string, title: string, card: string,
 *   summary: string, proof?: string, part?: string, for: string,
 *   link?: { href: string, text: string },
 *   pictures?: { file: string, tile?: string, look?: string }[],
 *   caption?: string, alt?: string }[]}
 */
export const WORK = [
  {
    id: "pre-university",
    group: "highlights",
    title: "Pre-University Program",
    card: "Ten sessions building one rover in small teams.",
    summary:
      "A program of ten sessions in which students, in teams of two or three, design, build and program their own rover, combining programming, engineering design, 3D design and printing, electronics, AI and robotics.",
    proof:
      "First group: ten sessions, from 27\u00a0December 2026 to 17\u00a0January 2027.",
    part: "The program, its sessions and its rover, with parts we design and 3D print in our lab.",
    for: "For Grade 11 and 12 students choosing a university major.",
    link: {
      href: "https://chronosleb.com/programs/pre-university/",
      text: "The program",
    },
    pictures: [
      {
        file: "pre-university-1.jpg",
        tile: "pre-university-1-tile.jpg",
      },
      {
        file: "pre-university-2.jpg",
        tile: "pre-university-2-tile.jpg",
        look: "low",
      },
    ],
    caption: "The rover, as a 3D model.",
    alt: "A 3D model of the four-wheel rover that the program's teams build",
  },
  {
    id: "e-shara",
    group: "highlights",
    title: "E-Shara, a glove that translates Lebanese Sign Language",
    card: "A wearable glove designed to translate Lebanese Sign Language.",
    summary:
      "A wearable glove designed to read the hand’s movements and translate Lebanese Sign Language. It began as a university capstone and is now developed in our lab.",
    proof:
      "In development: we are building the prototype now and still expanding our dataset of signs. We are looking for Deaf signers, schools and partners to develop it with.",
    part: "The product’s development, for Lebanese Sign Language.",
    for: "For Deaf and hard-of-hearing people in Lebanon, and those around them who don’t sign.",
    link: {
      href: "https://chronosleb.com/projects/e-shara/",
      text: "The project",
    },
    pictures: [
      {
        file: "e-shara-1.jpg",
      },
    ],
    caption: "The glove, as a 3D model.",
    alt: "The E-Shara glove from the palm and the back, with a close-up of its wrist unit showing the word Hello in Arabic and English",
  },
  {
    id: "landmine-robot",
    group: "highlights",
    title: "Autonomous landmine detection and extraction robot",
    card: "A demining rover that maps, drives itself and finds mines.",
    summary:
      "A tracked rover with a six-axis arm that maps its surroundings, drives itself and detects landmines.",
    proof: "Field-tested with dummy mines.",
    part: "All the software: mapping, autonomous navigation, mine detection and control of the arm.",
    for: "Internal project: a Chronos prototype.",
    pictures: [
      {
        file: "landmine-robot-1.jpg",
        look: "low wide",
      },
      {
        file: "landmine-robot-2.jpg",
        look: "right",
      },
    ],
  },
  {
    id: "emotion-recognition-autism",
    group: "highlights",
    title: "Assistive emotion recognition for children with autism",
    card: "A real-time tool that reads facial expressions to support children with autism.",
    summary:
      "A real-time emotion-recognition tool that helps children with autism, and the people around them, read facial expressions. It runs on a small device beside the camera, with no cloud.",
    proof:
      "About 92% development accuracy; the prototype and concept were acquired after a Gulf-region competition.",
    part: "The recognition software, and its training data, combined and cleaned from several public datasets.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "emotion-recognition-autism-1.jpg",
      },
    ],
  },
  {
    id: "fpv-drone",
    group: "highlights",
    title: "Custom-built drone, flight-tested under GPS jamming",
    card: "A drone designed, built and tuned from first principles.",
    summary:
      "A 5-inch carbon-fibre drone, with its motors, propellers and battery sized from thrust, weight and current calculations, and its flight control tuned for stable flight, GPS hold and return-to-home.",
    proof:
      "Built and flown; GPS, radio link and flight tested, including under GPS jamming.",
    part: "Design, build, tuning and flight testing.",
    for: "Internal project: a Chronos prototype.",
    pictures: [
      {
        file: "fpv-drone-1.jpg",
        look: "wide",
      },
      {
        file: "fpv-drone-2.jpg",
      },
    ],
  },
  {
    id: "road-speed-audit",
    group: "highlights",
    title: "Road-safety speed monitoring for municipalities",
    card: "Measures vehicle speeds on a road from one fixed camera.",
    summary:
      "A tool that measures vehicle speeds on a road from one fixed camera and reports what a municipality needs: average and 85th-percentile speeds and the share of drivers over the limit, each with its uncertainty.",
    proof:
      "95% of speed errors within 1.0\u00a0km/h on simulated video; not yet checked against radar on a real road.",
    part: "The measurement software, a road-scene simulator to test it against exact speeds, and thirteen experiments.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "road-speed-audit-1.jpg",
        look: "low",
      },
    ],
  },
  {
    id: "rotor-fault-recovery",
    group: "robotics",
    title: "Fail-safe flight software for drones that lose a rotor",
    card: "Detects a failing drone rotor in milliseconds and keeps flying.",
    summary:
      "Software that tracks how well each of a drone’s rotors still works, detects a failing one within tens of milliseconds and keeps the drone flying, even after it loses a rotor completely.",
    proof:
      "In simulation: 200 of 200 faults detected (median 30\u00a0ms) and 56 of 56 complete rotor losses recovered.",
    part: "The detection and recovery algorithms, a simulator, the tests and a technical paper.",
    for: "Internal project: a Chronos prototype.",
    pictures: [
      {
        file: "rotor-fault-recovery-1.png",
        look: "whole",
      },
    ],
  },
  {
    id: "imu-bench",
    group: "robotics",
    title: "Open-source testing and calibration platform for motion sensors",
    card: "An open-source tool: plug in a motion sensor and see it in 3D, live.",
    summary:
      "A real-time workbench for motion sensors: connect one and see it move as a live 3D model, with its signals, noise and calibration measured.",
    proof:
      "Published open source under the MIT licence. Streams a real sensor’s data 1,000 times a second; verified on real hardware and in flight simulation.",
    part: "All of it: sensor drivers, motion tracking, analysis, the 3D dashboard and the tests.",
    for: "For engineers, students and makers who work with motion sensors.",
    link: {
      href: "https://github.com/chronosleb/universal-imu-control-dashboard",
      text: "The code",
    },
    pictures: [
      {
        file: "imu-bench-1.jpg",
      },
    ],
  },
  {
    id: "star-tracker",
    group: "robotics",
    title: "Precision star tracker for night-sky photography",
    card: "A 3D-printed mount that lets a camera follow the stars.",
    summary:
      "A 3D-printed camera mount that turns with the sky, so long exposures of the stars stay sharp, with its motion timed from the mechanism’s exact geometry.",
    proof:
      "Designed and verified in software, with 110 automated tests; not built yet.",
    part: "The mechanism, the electronics and software, the error models and the printable parts.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "star-tracker-1.png",
        look: "whole",
      },
    ],
  },
  {
    id: "pid-light-tracker",
    group: "robotics",
    title: "Self-aiming two-axis light tracker",
    card: "A robot that turns to follow a light source on two axes.",
    summary:
      "A two-axis robot that senses where light is coming from and turns to face it, with each axis tuned separately for steady tracking.",
    proof: "Built and working, with CAD and a circuit simulation.",
    part: "Software and system design.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "pid-light-tracker-1.jpg",
      },
      {
        file: "pid-light-tracker-2.jpg",
        look: "low",
      },
    ],
  },
  {
    id: "aerial-super-resolution",
    group: "vision",
    title: "AI that sharpens satellite and drone imagery",
    card: "Sharper drone and satellite images, live or across whole maps.",
    summary:
      "An AI tool that enlarges drone and satellite images up to four times, for photos, whole map mosaics, video and live cameras, checked against real aircraft photos of the same ground.",
    proof:
      "On 65 real satellite tiles at 20\u00a0cm, it loses 43% less real detail than standard upscaling; live video runs at about 18\u00a0frames a second.",
    part: "The benchmark, the training and the tool.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "aerial-super-resolution-1.jpg",
      },
      {
        file: "aerial-super-resolution-2.jpg",
      },
    ],
    caption: "Left: the input, at 50 cm. Right: enhanced, at 20 cm.",
  },
  {
    id: "thermal-super-resolution",
    group: "vision",
    title: "Real-time AI enhancement for low-cost thermal cameras",
    card: "Makes a low-cost thermal camera’s video sharper, in real time.",
    summary:
      "A small neural network that upscales low-resolution thermal video in real time, so a cheap thermal camera on a drone or robot can do more of the work of an expensive one.",
    proof:
      "Doubles the resolution in real time: 20–30\u00a0frames a second on board a drone.",
    part: "The AI model, its training and running it on board.",
    for: "For a private client; details confidential.",
    pictures: [
      {
        file: "thermal-super-resolution-1.jpg",
      },
      {
        file: "thermal-super-resolution-2.jpg",
      },
    ],
    caption: "Left: the camera’s picture. Right: enhanced, ×2.",
  },
  {
    id: "intrusion-detection",
    group: "vision",
    title: "Intrusion detection system with live monitoring",
    card: "A small device that spots intruders and shows them live.",
    summary:
      "A small device that watches an area with a distance sensor and a camera. It recognises what moved, sounds an alarm, and sends live video, alerts and history to a web dashboard.",
    proof:
      "Built and tested from end to end: from movement to alarm, live picture and saved record.",
    part: "The device and the setup of its dashboard, working with two other students.",
    for: "For a university course.",
    pictures: [
      {
        file: "intrusion-detection-1.jpg",
      },
    ],
    caption: "As a 3D model, with a case design.",
    alt: "The device as a 3D model: a webcam and a distance sensor on a small black case, with the computer board under a clear window",
  },
  {
    id: "chronos-website",
    group: "vision",
    title: "The Chronos website, an interactive 3D showcase",
    card: "Our own site, with real 3D exhibits and a scroll-driven rover.",
    summary:
      "Our website: real-time 3D exhibits, films that play as you scroll, and a 3D rover you scroll through that explains its own parts.",
    proof: "Live at chronosleb.com.",
    part: "Design, 3D models, films and code.",
    for: "For students, partners and clients getting to know Chronos.",
    link: {
      href: "https://chronosleb.com",
      text: "chronosleb.com",
    },
    pictures: [
      {
        file: "chronos-website-1.jpg",
        look: "high",
      },
    ],
  },
  {
    id: "easypid",
    group: "vision",
    title: "easyPID, open-source control software for learners and makers",
    card: "An open-source control library that shows what each part of the controller does.",
    summary:
      "A controller library for electronics projects, with independent loops, protection against windup, filtering and optional automatic tuning. It shows what each part of the controller contributes, so learners can see why a system settles or doesn’t.",
    proof:
      "Published open source under the MIT licence, in the Arduino Library Manager.",
    part: "The library, its examples and its documentation.",
    for: "For makers, students and our own projects.",
    pictures: [
      {
        file: "easypid-1.png",
      },
    ],
  },
  {
    id: "ministry-case-management",
    group: "members-software",
    title: "Case management system for a Lebanese ministry",
    card: "A helpdesk that a ministry’s teams use every day.",
    summary:
      "A helpdesk and case management system with set steps for each case, user roles and permissions, a form builder, automatic call dispatch, WhatsApp, SMS and email messages, reports, and a mobile app that works without internet.",
    proof:
      "About 100 users a day. Delivered with training documents for every role and training sessions on site.",
    for: "For the Lebanese Ministry of Social Affairs.",
    pictures: [
      {
        file: "ministry-case-management-1.jpg",
      },
    ],
    alt: "A reporting screen with a bar chart and a ring chart",
  },
  {
    id: "touch-chatbot",
    group: "members-software",
    title: "Customer service chatbot in Arabic and English",
    card: "A bilingual chatbot for a mobile operator.",
    summary:
      "A chatbot that lets customers do simple tasks such as recharging their line, answers questions with an AI assistant, and passes them to a person when it can’t help.",
    proof: "Built, and connected to the operator’s own systems.",
    for: "For Touch, a mobile operator in Lebanon.",
    pictures: [
      {
        file: "touch-chatbot-1.jpg",
      },
    ],
    alt: "Two phone screens of a chatbot, in Arabic and in English",
  },
  {
    id: "cabbis",
    group: "members-software",
    title: "Cabbis, a booking and dispatch platform for taxi companies",
    card: "Apps for passengers and drivers, and a dispatch tool.",
    summary:
      "A platform that taxi companies subscribe to: an app for passengers, an app for drivers, and a dispatch tool connected to their call centres.",
    proof: "In service for about ten years, with up to 4,000\u00a0trips a day.",
    for: "For taxi companies, one of them in Lebanon.",
    pictures: [
      {
        file: "cabbis-1.jpg",
      },
    ],
    alt: "A taxi booking app on a phone beside a map of numbered taxis",
  },
  {
    id: "drum-lessons-platform",
    group: "members-software",
    title: "Online platform for learning the drums",
    card: "A large library of protected video lessons.",
    summary:
      "A website that teaches the drums through a large library of videos, with every frame encrypted to stop the lessons from being copied.",
    for: "For a private client; details confidential.",
  },
];

/** Our members' own record, from before and alongside Chronos. */
export const RECORD_LEAD =
  "Our team members’ own achievements, from before and alongside Chronos: the teaching, mentoring and competition experience they bring to our work.";
export const FIGURES = [
  {
    n: "250–400",
    lead: "people a year at NASA Space Apps Beirut,",
    text: "a weekend contest to solve real problems with NASA’s data. One of our members led its technical side and trained the teams, 2021–2024.",
  },
  {
    n: "6 times",
    lead: "a team our members mentored there reached the world’s top\u00a010.",
    text: "The contest runs in cities around the world.",
  },
  {
    n: "2nd place",
    lead: "of more than 95 teams at World Robot Olympiad Lebanon, 2023,",
    text: "a student robotics contest. The task was a car that drives itself; our members built theirs in 20 days.",
  },
];
export const RECORD = [
  {
    when: "2026",
    where: "Workshops for student coders.",
    what: "How to save and share code with Git and GitHub, and how to start in AI, at the CodewithSerah bootcamp and LAU Byblos.",
  },
  {
    when: "2025",
    where: "DevFest Tripoli, a Google Developer Groups event.",
    what: "A talk on running AI on small computers.",
  },
  {
    when: "2021–2024",
    where: "National Physics Day.",
    what: "Founded at RHU and led at Balamand, LAU, AUB and the Lebanese University.",
  },
];
