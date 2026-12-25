// The four programs. Programs 01, 02 and 04 come from the official English
// content supplied by Chronos; program 03 and its two streams come from the
// later restructuring brief (docs/content/program-route-migration.md), which
// merged the old programs 03 and 04. `n` is the program's number on the site;
// `slug` is its URL (/programs/<slug>/). Pages, structured data and llms.txt
// all read this.
//
// `status` says where each program stands today, in one or two sentences
// (the owners, 2026-12-09). Program pages and llms.txt show it: change it the
// day it stops being true.
export const programs = [
  {
    n: "01",
    slug: "pre-university",
    title: "Pre-University Program",
    aud: "Grades 11–12",
    // The first group's dates, time, team size, price and place are the
    // program's posters' (Rami, 2026-12-25). They give no end time, so the
    // site doesn't either. The price is per student (Rami, the same day).
    // `place` is the lab, as the posters write it; the site's own address
    // stays the Google Business Profile's (STREET in identity.js).
    duration: "10 sessions",
    schedule: "27 December 2026 to 17 January 2027, from 12 pm",
    starts: "2026-12-27",
    ends: "2027-01-17",
    sessionDays:
      "Sun 27, Mon 28 and Wed 30 December 2026; Sat 2, Mon 4, Tue 5, Sat 9, Sun 10, Sat 16 and Sun 17 January 2027",
    team: "2 or 3 students",
    price: "$200 per student for the 10 sessions",
    place: "Omran Center, Almakdisi Street, Hamra, Beirut",
    status: "Starts on Sunday 27 December 2026. Sign up with the online form.",
    // The sign-up form (the owners, 2026-12-09).
    signup: "https://forms.gle/1hCwYbcWiopLQEg56",
    theme: "Explore your future.",
    summary:
      "Connect different technical skills in one project you design, build, and test.",
    detail:
      "Students work in teams of two or three on a hands-on project combining programming, engineering design, 3D design and printing, electronics, electrical systems and integration, AI applications, and robotic systems.",
    goal: "Experience several fields before university, understand your interests and abilities, and choose your major based on real experience.",
    subjects: [
      "Programming",
      "Engineering design",
      "3D design & printing",
      "Electronics",
      "Electrical integration",
      "AI applications",
      "Robotics",
    ],
    // How the Programs exhibition (/programs/) introduces it.
    exhibition: {
      verb: "EXPLORE",
      headline: ["EXPLORE YOUR", "FUTURE."],
      text: "Discover engineering through a hands-on project combining programming, design, electronics, and robotics.",
      meta: "Grades 11–12 / 10 sessions",
    },
  },
  {
    n: "02",
    slug: "applied-skills",
    title: "Applied Skills Training",
    aud: "University students & recent graduates",
    duration: "2–3 months per module",
    schedule: "Two days weekly during the academic semester",
    status: "Starts in early 2027. Ask the team how to join.",
    theme: "Knowledge into practice.",
    summary:
      "Specialized expertise connected to the realities of productive work.",
    detail:
      "Hands-on, theory-backed training in mechanical, electrical and electromechanical engineering, programming, architecture and civil engineering, and media. Modules address practical skills left out of traditional curricula, shaped by Lebanon’s constraints, emerging opportunities, and locally and regionally available resources.",
    goal: "Build job-ready, specialized expertise that can be deployed directly in productive projects and enterprises.",
    subjects: [
      "Mechanical engineering",
      "Electrical engineering",
      "Electromechanical engineering",
      "Programming",
      "Architecture & civil engineering",
      "Media",
    ],
    // How the Programs exhibition (/programs/) introduces it.
    exhibition: {
      verb: "SPECIALIZE",
      headline: ["BUILD YOUR", "EXPERTISE."],
      text: "Develop practical, specialized skills that connect technical knowledge to real productive work.",
      meta: "University students and recent graduates",
    },
  },
  {
    n: "03",
    slug: "product-development",
    title: "Product Development",
    aud: "University teams & Chronos-initiated development teams",
    duration: "Project development",
    schedule: "Agreed per project with the team",
    status:
      "Takes university projects now, such as final-year projects. The first, the E-Shara glove, began as a university capstone and is now a working prototype.",
    theme: "From ideas to production.",
    summary:
      "We develop products and incubate startups: university projects we turn into viable products, and our own ideas that become new startups in Lebanon, for local and export markets.",
    detail:
      "Chronos develops products and incubates startups through two complementary paths: supporting university students in transforming their projects into viable products, and initiating its own projects that become new startups in Lebanon.",
    goal: "Develop technically and economically viable products, and the foundations for new productive enterprises in Lebanon.",
    subjects: [
      "Product development",
      "Startup incubation",
      "University project incubation",
      "Research & engineering",
      "Prototyping & testing",
      "Production costs & feasibility",
      "Market analysis",
      "Manufacturing readiness",
    ],
    // How the Programs exhibition (/programs/) introduces it.
    exhibition: {
      verb: "DEVELOP",
      headline: ["FROM IDEAS", "TO PRODUCTION."],
      text: "We develop products and incubate startups: university projects we turn into viable products, and our own ideas that become new startups in Lebanon, for local and export markets.",
      meta: "PRODUCTS / STARTUPS",
    },
  },
  {
    n: "04",
    slug: "consulting",
    title: "Consulting and Engineering Services",
    aud: "Individuals, businesses & institutions",
    duration: "Project-based",
    schedule: "Agreed per project with the client",
    status: "Open now. Tell the team what you need.",
    theme: "Expertise put to work.",
    summary:
      "Technical services that connect the lab to real engineering challenges.",
    detail:
      "Working alongside students, the lab team offers software development, machine and mechanical component design, electronic and robotic systems engineering, and custom technical solutions for businesses and factories. Revenue is reinvested into expanding the lab’s infrastructure.",
    goal: "Sustain and expand the laboratory while immersing the team and students in the real challenges productive businesses face.",
    subjects: [
      "Software development",
      "Machine design",
      "Mechanical components",
      "Electronics & robotics",
      "Custom technical solutions",
      "Applied engineering",
    ],
    // How the Programs exhibition (/programs/) introduces it.
    exhibition: {
      verb: "COLLABORATE",
      headline: ["SOLVE REAL", "PROBLEMS."],
      text: "Provide software, mechanical, electronic, robotic, and customized engineering solutions.",
      meta: "Businesses in Lebanon and abroad",
    },
  },
];

// The two streams of Program 03, Product Development.
export const productStreams = [
  {
    id: "university",
    n: "01",
    title: "University Project Incubation",
    origin: "STUDENTS INITIATE / CHRONOS DEVELOPS",
    intro:
      "University students bring their own projects to Chronos. We help develop them beyond their original academic requirements, connecting technical work with the realities of production.",
    goal: "Transform university projects into technically and economically viable products that can be manufactured and commercialized through productive enterprises in Lebanon.",
    support: [
      "Technical mentorship",
      "Research and development",
      "Laboratory equipment and infrastructure",
      "Engineering design",
      "Prototyping and testing",
      "Production feasibility studies",
      "Cost analysis",
      "Market research",
      "Moving from prototypes toward viable products",
    ],
  },
  {
    id: "enterprise",
    n: "02",
    title: "Development of New Productive Enterprises",
    origin: "CHRONOS INITIATES / NEW ENTERPRISES PRODUCE",
    intro:
      "Chronos identifies productive opportunities and initiates product-development projects. Multidisciplinary teams build the required expertise and develop products with the explicit goal of establishing new productive companies in Lebanon.",
    goal: "Develop products that provide the technical and economic foundations for establishing new productive enterprises in Lebanon.",
    support: [
      "Identifying product opportunities",
      "Assessing technical and economic feasibility",
      "Building multidisciplinary development teams",
      "Research and engineering",
      "Designing and prototyping products",
      "Studying production processes and costs",
      "Identifying potential markets",
      "Preparing products for manufacturing",
      "Supporting the establishment of new productive enterprises",
    ],
  },
];

export const enterpriseProcess = [
  "Identify opportunity",
  "Research & develop",
  "Design & prototype",
  "Assess production",
  "Establish productive enterprise",
];

export const productionConsiderations = [
  "Product design and engineering",
  "Research and development",
  "Prototyping and testing",
  "Materials and manufacturing processes",
  "Production costs",
  "Financial feasibility",
  "Market analysis",
  "Manufacturing readiness",
];

// A project goes in a category only once its origin is verified. Never infer
// it from a project's academic context or media.
export const projectOrigins = [
  {
    id: "university",
    title: "University-initiated projects",
    description: "Projects brought to Chronos by university students.",
  },
  {
    id: "chronos",
    title: "Chronos-initiated projects",
    description:
      "Product-development projects initiated by Chronos toward new productive enterprises.",
  },
];
