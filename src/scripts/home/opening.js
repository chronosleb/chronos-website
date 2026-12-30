// The navbar lies on the opening's picture. It gets its own ground back once the
// page is scrolled (home.css).
export function startOpening() {
  const look = () =>
    document.documentElement.classList.toggle("op-away", scrollY > 12);
  addEventListener("scroll", look, { passive: true });
  look();
}
