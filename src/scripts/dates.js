/**
 * Once a program's last day is over (in Beirut), what's said about it gives way
 * to what to do next, without a new release of the site: `data-ends`, then
 * `data-after` and, for a link, `data-after-href`.
 */
export function startDates() {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
  }).format(new Date());
  for (const el of document.querySelectorAll("[data-ends]")) {
    if (today <= el.dataset.ends) continue;
    el.textContent = el.dataset.after ?? "";
    if (el.dataset.afterHref) el.href = el.dataset.afterHref;
  }
}
