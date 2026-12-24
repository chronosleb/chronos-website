// robots.txt: the same policy for search and AI crawlers as chronosleb.com.
import { robotsTxt } from "../../../src/data/robots.js";

export const GET = ({ site }) =>
  new Response(
    robotsTxt({ site, preview: process.env.SITE_ENV === "preview" }),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
