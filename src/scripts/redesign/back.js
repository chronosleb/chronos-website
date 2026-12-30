// The ways back to the homepage from its pages: the button in the navbar and the
// section's name over a page's title ([data-back]). Somebody who came from the
// homepage goes back in history, so they land exactly where they were (chrome.js
// puts the homepage's position back). Anybody else gets the link: the homepage
// at the section the page belongs to.

/** The hash the page opened with: another one may be a step of its own. */
const opened = location.hash;

/** How many steps of the history lead to the homepage; 0 if none is known. */
function stepsHome() {
  const { referrer } = document;
  if (!URL.canParse(referrer)) return 0;
  const from = new URL(referrer);
  if (from.origin !== location.origin || from.pathname !== "/") return 0;
  // Each # link followed on the page is a step too (scroll.js counts them).
  const depth = history.state?.depth ?? 0;
  if (!depth && location.hash !== opened) return 0;
  return depth + 1;
}

export function startBack() {
  for (const link of document.querySelectorAll("[data-back]"))
    link.addEventListener("click", (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const steps = stepsHome();
      if (!steps || history.length <= steps) return;
      e.preventDefault();
      history.go(-steps);
    });
}
