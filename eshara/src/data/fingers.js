// The five fingers, thumb first, as the glove's back shows them from left to
// right, and what the wrist says for how many are up. Counting is the one
// reading this page does itself: the glove's own signs are the team's to show.
/** @type {{ id: "thumb" | "index" | "middle" | "ring" | "little", name: string, ar: string }[]} */
export const FINGERS = [
  { id: "thumb", name: "Thumb", ar: "الإبهام" },
  { id: "index", name: "Index", ar: "السبّابة" },
  { id: "middle", name: "Middle", ar: "الوسطى" },
  { id: "ring", name: "Ring", ar: "البنصر" },
  { id: "little", name: "Little", ar: "الخنصر" },
];

/**
 * The order the fingers' pictures are laid on the hand, by place in FINGERS:
 * the thumb first, which tucks behind the others; then from the little finger,
 * so each covers the seam of the last.
 */
export const STACK = [0, 4, 3, 2, 1];

/** What the wrist says before anyone touches the hand. */
export const HELLO = ["مرحبا", "Hello"];
/** By how many fingers are up. */
export const COUNT = [
  ["صفر", "Zero"],
  ["واحد", "One"],
  ["اثنان", "Two"],
  ["ثلاثة", "Three"],
  ["أربعة", "Four"],
  ["خمسة", "Five"],
];

/** What a screen reader hears when the hand changes. */
export const SAID = {
  en: "{up} fingers up. The wrist shows {word}.",
  ar: "الأصابع المرفوعة: {up}. تعرض الشاشة: {word}.",
};

/** How tall each finger's bar stands in the mark, hand open (Bars.astro). */
export const HEIGHTS = [0.47, 0.81, 0.9, 0.79, 0.58];
