// Native details and anchor links are the fallback. Enhance to a small tabbed
// explorer; session changes never drive the rover or take over page scrolling.
export function startCurriculum() {
  const root = document.querySelector("[data-curriculum]");
  if (!root || root.dataset.enhanced) return;
  const list = root.querySelector("[data-session-list]");
  const panels = [...root.querySelectorAll("[data-session-panel]")];
  const links = [...list.querySelectorAll("[data-session-link]")];
  const buttons = links.map((link) => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = link.id;
    button.className = link.className;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-label", link.getAttribute("aria-label"));
    button.setAttribute("aria-controls", link.hash.slice(1));
    button.append(...link.childNodes);
    link.parentElement.setAttribute("role", "presentation");
    link.replaceWith(button);
    return button;
  });
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Choose a learning session");
  panels.forEach((panel, index) => {
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", buttons[index].id);
    panel.tabIndex = 0;
    panel.querySelector("details").open = true;
  });

  function select(index, { focus = false, address = true } = {}) {
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
      buttons[i].setAttribute("aria-selected", String(i === index));
      buttons[i].tabIndex = i === index ? 0 : -1;
    });
    if (address) history.replaceState(null, "", `#${panels[index].id}`);
    if (focus) buttons[index].focus();
  }
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", (event) => {
      let next;
      if (["ArrowRight", "ArrowDown"].includes(event.key))
        next = (index + 1) % buttons.length;
      else if (["ArrowLeft", "ArrowUp"].includes(event.key))
        next = (index + buttons.length - 1) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      select(next, { focus: true });
    });
  });
  function fromAddress() {
    const index = panels.findIndex((p) => `#${p.id}` === location.hash);
    if (index >= 0) select(index, { address: false });
    else if (!root.dataset.enhanced) select(0, { address: false });
  }
  fromAddress();
  root.dataset.enhanced = "true";
  addEventListener("hashchange", fromAddress);
}
