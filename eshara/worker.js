// E-Shara's site on Cloudflare: one address, eshara.chronosleb.com. The other
// spellings of the name (ishara., e-shara.) lead to the same page on it, for
// good (301), so search engines count them all as one site.
export const HOME = "eshara.chronosleb.com";
export const OTHER_NAMES = ["ishara.chronosleb.com", "e-shara.chronosleb.com"];

/** Where a request for another spelling goes, or null for the site itself. */
export function moved(address) {
  const url = new URL(address);
  if (!OTHER_NAMES.includes(url.hostname)) return null;
  url.protocol = "https:";
  url.hostname = HOME;
  url.port = "";
  return url.href;
}

export default {
  fetch(request, env) {
    const to = moved(request.url);
    return to ? Response.redirect(to, 301) : env.ASSETS.fetch(request);
  },
};
