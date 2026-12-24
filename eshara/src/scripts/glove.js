// The site's opening (Word.astro): the glove, drawn from the hand without
// its fingers and a strip of bends for each finger, and the word's five
// letters, which lower as the five fingers fold.
import hand from "../data/hand.json" with { type: "json" };
import { FINGERS, STACK } from "../data/fingers.js";
import { onMove, onRead, press, wave } from "./hand.js";
import { outline } from "./word.js";

// The word is written from the right, the hand counted from the left: each
// letter follows the finger at its own place, the إ with the little finger.
const follows = (letter) => FINGERS.length - 1 - letter;

const load = async (src) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

export function startWord(root) {
  const letters = [...root.querySelectorAll("[data-letter]")];
  const canvas = root.querySelector("canvas");
  const context = canvas.getContext("2d");
  let pictures;

  const draw = (bends) => {
    if (!pictures) return;
    const [rest, ...strips] = pictures;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(rest, 0, 0);
    for (const i of STACK) {
      const [x, y, w, h] = hand.fingers[FINGERS[i].id].box;
      const at = Math.min(1, Math.max(0, bends[i])) * (hand.levels - 1);
      context.drawImage(strips[i], Math.round(at) * w, 0, w, h, x, y, w, h);
    }
  };

  onMove((bends) => {
    letters.forEach((letter, i) =>
      letter.setAttribute("d", outline(i, Math.min(1.05, bends[follows(i)]))),
    );
    draw(bends);
  });

  const targets = [...root.querySelectorAll("[data-finger]")];
  targets.forEach((target, i) => {
    target.addEventListener("click", () => press(i));
    target.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      press(i);
    });
  });
  onRead((_, __, goals) =>
    goals.forEach((to, i) =>
      targets[i].setAttribute("aria-pressed", String(to > 0.5)),
    ),
  );

  // The strips wait until the page is readable; the open hand is already there.
  const start = async () => {
    const { rest, ...strips } = root.dataset;
    pictures = await Promise.all(
      [rest, ...FINGERS.map(({ id }) => strips[id])].map(load),
    );
    onMove(draw);
    // In a tab nobody is looking at, nothing drawn reaches the screen: the
    // picture stays, and the hand waves once someone comes.
    requestAnimationFrame(() => {
      root.classList.add("ready");
      setTimeout(wave, 500);
    });
  };
  if (document.readyState === "complete") start().catch(() => {});
  else addEventListener("load", () => start().catch(() => {}), { once: true });
}

/** The wrist's words, wherever a page shows them (Screen.astro). */
let lit = false;
export function startScreens() {
  if (lit) return; // a page with two pictures asks twice
  lit = true;
  const screens = [...document.querySelectorAll("[data-screen]")];
  onMove((bends) => {
    for (const screen of screens)
      screen.querySelectorAll("[data-bar]").forEach((bar, i) => {
        const h = 11 * (1 - 0.8 * Math.max(0, bends[i]));
        bar.setAttribute("height", h.toFixed(2));
        bar.setAttribute("y", (88 - h).toFixed(2));
      });
  });
  onRead(([arabic, english], up) => {
    for (const screen of screens) {
      screen.querySelector("[data-ar]").textContent = arabic;
      screen.querySelector("[data-en]").textContent = english;
    }
    // Only the first: a page with two pictures says it once.
    const said = document.querySelector("[data-said]");
    if (said)
      said.textContent = said.dataset.said
        .replace("{up}", String(up))
        .replace("{word}", `${arabic}, ${english}`);
  });
}
