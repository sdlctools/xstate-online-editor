/**
 * **What a result was to the one it is shown for**: a win, a draw, a loss, a
 * match not finished yet, or no match at all.
 */
export type ResultOutcome = "win" | "draw" | "loss" | "unfinished" | "none";

/**
 * The glyph each outcome is written as by default — text, so the tone beside
 * it is never the only signal: `W`, `D`, `L`, `*` for an unfinished match and
 * an en dash for none. A competition with its own notation passes each mark's
 * `glyph` instead — a chess app `1`, `½`, `0`; a Hebrew screen its own letters;
 * a team match its score ("4½").
 */
export const RESULT_GLYPHS: Readonly<Record<ResultOutcome, string>> = {
  win: "W",
  draw: "D",
  loss: "L",
  unfinished: "*",
  none: "–",
};
