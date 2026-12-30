// Smooth page scrolling for the redesigned homepage, with Lenis
// (https://github.com/darkroomengineering/lenis, MIT): the mouse wheel and
// trackpad glide instead of stepping, so the page and the film move as one.
// Touch keeps the phone's own scrolling, the keyboard keeps the browser's,
// and with reduced motion nothing changes at all.
//
// In-page links (#lab, #contact, …) glide too: they still change the address
// and move the focus, as a plain jump would.
//
// Lenis is most of a page's JavaScript, so it comes once the page runs. Until
// it's here (or if it never is), the browser scrolls by itself.

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let started = false;
let lenis = null; // once it's here

const barHeight = () => document.querySelector(".bar")?.offsetHeight ?? 0;

/** Scroll to a position on the page, gliding when that's on. */
export function scrollToY(y) {
  if (lenis) lenis.scrollTo(y);
  else scrollTo({ top: y, behavior: reduced.matches ? "auto" : "smooth" });
}

/** Go straight to a position, with no glide (coming back to the homepage). */
export function jumpToY(y) {
  if (!lenis) {
    scrollTo({ top: y, behavior: "instant" });
    return;
  }
  // Lenis measures the page on its own schedule: it would clamp a jump to a
  // page height it hasn't measured yet. And a glide still under way would
  // carry the page off again after the jump: stop it first.
  lenis.resize();
  lenis.reset();
  lenis.scrollTo(y, { immediate: true, force: true });
}

/** Scroll an element to just under the navbar, as a # link does. */
export function scrollToElement(el) {
  scrollToY(el.getBoundingClientRect().top + scrollY - barHeight());
}

export function startSmoothScroll() {
  if (reduced.matches || started) return;
  started = true;
  import("lenis").then(
    ({ default: Lenis }) => {
      lenis = new Lenis({
        autoRaf: true,
        lerp: 0.1,
        smoothWheel: true,
        syncTouch: false,
      });
    },
    () => {},
  );
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href^="#"]');
    const id = link && decodeURIComponent(link.hash.slice(1));
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (location.hash !== link.hash) {
      // How far the page has gone since it opened (back.js counts on it).
      const depth = (history.state?.depth ?? 0) + 1;
      history.pushState({ depth }, "", link.hash);
    }
    scrollToElement(target);
    if (target.hasAttribute("tabindex")) target.focus({ preventScroll: true });
  });
}
