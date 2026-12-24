// The hand every picture on the page shares: five fingers, each bent from 0
// (straight) to 1 (folded). Press one anywhere, on the glove or on a key, and
// everything that watches the hand moves with it: the glove, the word's
// letters, the wrist and the signal lines.
import { COUNT, FINGERS, HELLO } from "../data/fingers.js";

const STIFF = 190; // the spring each finger moves on
const DAMP = 21;
const STEP = 1 / 60;
const TAIL = 1.1; // seconds the hand keeps "running" once still, for the lines

const still = matchMedia("(prefers-reduced-motion: reduce)");
const goal = FINGERS.map(() => 0);
const bend = FINGERS.map(() => 0);
const speed = FINGERS.map(() => 0);
const movers = new Set();
const readers = new Set();
let timers = [];
let greeted = false;
let last = 0;
let left = 0; // time not yet simulated
let quiet = 0;
let running = false;

/** One step of the spring, for a finger's [bend, speed]. */
export function spring(at, v, to) {
  const next = v + ((to - at) * STIFF - v * DAMP) * STEP;
  return [at + next * STEP, next];
}

function step() {
  let moving = false;
  goal.forEach((to, i) => {
    [bend[i], speed[i]] = spring(bend[i], speed[i], to);
    if (Math.abs(to - bend[i]) < 0.002 && Math.abs(speed[i]) < 0.02) {
      bend[i] = to;
      speed[i] = 0;
    } else moving = true;
  });
  return moving;
}

function frame(now) {
  left += Math.min(0.1, (now - last) / 1000);
  last = now;
  let steps = 0;
  let moving = false;
  for (; left >= STEP; left -= STEP, steps++) moving = step() || moving;
  if (steps) {
    quiet = moving || timers.length ? 0 : quiet + steps * STEP;
    movers.forEach((show) => show(bend, steps));
  }
  if (quiet > TAIL) running = false;
  else requestAnimationFrame(frame);
}

function run() {
  quiet = 0;
  if (still.matches) {
    // Straight to the new hand. The lines still get the change, as one step.
    goal.forEach((to, i) => ([bend[i], speed[i]] = [to, 0]));
    movers.forEach((show) => show(bend, 24));
    return;
  }
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function read() {
  const up = goal.filter((to) => to < 0.5).length;
  readers.forEach((show) => show(COUNT[up], up, goal));
}

/** Calls `show(bends, steps)` now and whenever the hand moves. */
export function onMove(show) {
  movers.add(show);
  show(bend, 0);
}
/** Calls `show([arabic, english], up, goals)` when someone changes the hand. */
export const onRead = (show) => readers.add(show);

/**
 * Folds or raises one finger of `hand`, five 0s and 1s. The middle finger
 * never stands without a neighbour: it goes down with the second of them, and
 * brings the index up with it. A real hand is much the same, and nobody wants
 * that gesture on this page.
 */
export function fold(hand, finger) {
  const [INDEX, MIDDLE, RING] = [1, 2, 3];
  hand[finger] = hand[finger] ? 0 : 1;
  if (hand[MIDDLE] || !hand[INDEX] || !hand[RING]) return;
  if (finger === MIDDLE) hand[INDEX] = 0;
  else hand[MIDDLE] = 1;
}

/** Folds a finger, or raises it again, and moves what follows it. */
export function press(finger) {
  timers.forEach(clearTimeout);
  if (timers.length) goal.fill(0); // a press during the hello ends it
  timers = [];
  greeted = true;
  fold(goal, finger);
  run();
  read();
}

/** The hello: each finger folds and rises after the one before it. */
export const WAVE = FINGERS.flatMap((_, i) => {
  const at = (FINGERS.length - 1 - i) * 95;
  return [
    { at, finger: i, to: 0.92 },
    { at: at + 330, finger: i, to: 0 },
  ];
});

/** Waves once, if nobody has touched the hand and motion is welcome. */
export function wave() {
  if (greeted || still.matches) return;
  greeted = true;
  timers = WAVE.map(({ at, finger, to }) =>
    setTimeout(() => {
      goal[finger] = to;
      run();
    }, at),
  );
  timers.push(
    setTimeout(() => (timers = []), Math.max(...WAVE.map((w) => w.at)) + 50),
  );
}

export { HELLO };
