import { watchVisibility } from "../visibility.js";
import { still } from "./shots.js";
/** One small movement when a part arrives, once; then it stands still. Until then it carries `wait`, afterwards `came`. */
export function arrive(sel, share = 0.12) {
  const el = document.querySelector(sel);
  if (!el || still) return;
  el.classList.add("wait");
  const seen = watchVisibility(el, { threshold: share }, (visible) => {
    if (!visible) return;
    seen.disconnect();
    el.classList.remove("wait");
    el.classList.add("came");
  });
}
