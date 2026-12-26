// On a phone, a sentence that reads as one line on a desktop becomes a block.
// So, on phones only, a long paragraph is shortened to its short form
// (short.js), with no "More" button. The words left out stay in the page,
// hidden on a phone only (for search engines, and in case the phone turns
// sideways), and nothing changes on a desktop. Sections of several
// paragraphs and lists of tags show whole.
//
// This runs once the page has loaded, so it only shortens paragraphs below
// the first screen, where nothing visible moves. The title's lead, on the
// first screen, arrives short already (PageHead.astro).
import { cutPoint } from "./short.js";

const SINGLE = [
  ".page-lead",
  ".head-row .lead",
  ".page-cols .lead",
  ".svc-lead",
  ".program .info > p",
  ".person p:last-child",
  ".now .txt p",
  ".reel-copy p",
  ".prog-body > p:not(.prog-meta, .prog-status)",
].join(", ");

/** The text node and offset at a character of an element's text. */
function pointAt(el, at) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let seen = 0;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const length = node.textContent.length;
    if (seen + length >= at) return { node, offset: at - seen };
    seen += length;
  }
  return null;
}

/** Leave out the rest of a paragraph on a phone, after its short form. */
function shorten(p) {
  const cut = cutPoint(p.textContent);
  const start = cut && pointAt(p, cut.at);
  if (!start) return;
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(p, p.childNodes.length);
  const rest = document.createElement("span");
  rest.className = "phone-rest";
  rest.append(range.extractContents());
  if (cut.stop) {
    const stop = document.createElement("span");
    stop.className = "phone-stop";
    stop.textContent = ".";
    p.append(stop);
  }
  p.append(rest);
}

export function startPhoneText() {
  if (!matchMedia("(max-width: 760px)").matches) return;
  // A paragraph made short when the page was built already has its rest; a
  // section of several paragraphs (.page-prose) reads whole, its lead too.
  for (const p of document.querySelectorAll(SINGLE))
    if (!p.querySelector(".phone-rest") && !p.closest(".page-prose"))
      shorten(p);
  // A film's words start closed: they'd be a long scroll there.
  for (const words of document.querySelectorAll("[data-phone-closed]"))
    words.removeAttribute("open");
  // Done (the tests wait for it before checking what's left whole).
  document.documentElement.dataset.phoneText = "done";
}
