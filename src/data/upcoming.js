// The parts of the site that aren't ready, shown on the Coming soon page
// (src/pages/coming-soon.astro). Pages don't show placeholders for them. Only
// state what is true: no dates until the team has set them. Remove an entry
// when its part goes live.
export const upcoming = [
  {
    id: "arabic",
    title: "The Arabic version",
    native: { text: "النسخة العربية", lang: "ar" },
    status: "Planned",
    text: "A full Arabic translation of this site. Until then, the original program content is available in the lab definition document.",
  },
  {
    id: "film",
    title: "The Chronos film",
    status: "Awaiting the approved film",
    text: "An introduction to the lab: the work, the people and the reason. It will play on the home page once the official film is supplied.",
  },
  {
    id: "projects",
    title: "Project records",
    status: "Being verified",
    text: "Records of university-initiated and Chronos-initiated projects. Each is published once its origin, team and stage are verified.",
  },
  {
    id: "photography",
    title: "Photography of the space",
    status: "Awaiting approved media",
    text: "Photos and video of the workspace, the equipment and the work in it.",
  },
  {
    id: "hours",
    title: "Opening hours and access",
    status: "By appointment",
    text: "Public opening hours, and a way to book time in the shared workspace or on the equipment. For now, visits are by appointment: ask the team.",
  },
  {
    id: "schedule",
    title: "Program dates",
    status: "Early 2027",
    text: "The exact start date of Applied Skills Training, which starts in early 2027. The Pre-University Program runs from 27 December 2026 to 17 January 2027; Product Development and engineering services are open now.",
  },
];
