// The founding team: [name, title]. Rami, 2026-12-17: one title each, in his
// words, instead of a role and a bio.
export const people = [
  ["Razan Hmede", "Robotics Engineer"],
  ["Rami Kronbi", "Robotics & Perception Engineer"],
  ["Mohammad Younes", "Mechanical Engineer"],
  ["Mohammad El Hajj Hassan", "Electronics Engineer"],
  ["Hawraa AlHellani", "Electrical Systems Engineer"],
  ["Raghad Hmede", "Software Developer"],
  ["Hadi Hosni", "Software Developer"],
  ["Najib Kheireddine", "Electronics Engineer"],
];

/**
 * People's own sites, once they agree to be linked (docs/ENTITY-FACTS.md,
 * People). Our story links the name to the site, and structured data uses
 * the site's own ID for the person, so search engines join the two pages.
 * @type {Record<string, { url: string, id: string, profiles: string[] }>}
 */
export const personalSites = {
  "Rami Kronbi": {
    url: "https://ramikronbi.com/",
    id: "https://ramikronbi.com/#person",
    profiles: ["https://www.linkedin.com/in/rami-kronbi/"],
  },
};
