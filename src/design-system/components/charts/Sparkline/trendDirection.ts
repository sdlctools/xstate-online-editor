/** Which way a series went, start to end. */
export type TrendDirection = "rise" | "fall" | "flat";

/**
 * **Which way a series went** — its last value against its first: higher is
 * `rise`, lower `fall`, equal (or one value) `flat`; no values, `undefined`
 * (nothing to say). Pure.
 */
export const trendDirection = (values: readonly number[]): TrendDirection | undefined => {
  if (values.length === 0) return undefined;
  const first = values[0];
  const last = values[values.length - 1];
  return last > first ? "rise" : last < first ? "fall" : "flat";
};

/** The direction of a signed change (`+12` rises, `-3` falls, `0` is flat). */
export const directionOfChange = (change: number): TrendDirection => (change > 0 ? "rise" : change < 0 ? "fall" : "flat");
