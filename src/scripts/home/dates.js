/**
 * Once a program's last day is over (in Beirut), its dates give way to what to
 * do next, without a new release of the site: `data-ends`, `data-after`.
 */
export function startDates() {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
  }).format(new Date());
  for (const when of document.querySelectorAll("#programs [data-ends]"))
    if (today > when.dataset.ends) when.textContent = when.dataset.after;
}
