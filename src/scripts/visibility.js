// Whether a view (3D, or one of the pre-rendered films) is on screen, so it
// only draws while it can be seen.
// Browsers without IntersectionObserver get "always visible": the view still
// works, it just keeps drawing when scrolled away.

/**
 * Call onChange(visible) when the element enters or leaves the screen.
 * Returns an object with disconnect(), like the observer it wraps.
 * @param {Element | null} element
 * @param {IntersectionObserverInit} options
 * @param {(visible: boolean) => void} onChange
 */
export function watchVisibility(element, options, onChange) {
  if (!("IntersectionObserver" in window)) {
    queueMicrotask(() => onChange(true));
    return { disconnect() {} };
  }
  const observer = new IntersectionObserver(
    (entries) => onChange(entries[0].isIntersecting),
    options,
  );
  observer.observe(element);
  return observer;
}
