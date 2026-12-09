/** What a number must be to be reported. */
export type NumberRules = {
  /** The smallest it takes (inclusive, unless `aboveMin`). Absent, no floor. */
  min?: number;
  /** `min` itself is not taken: a length above zero is `min={0} aboveMin`. */
  aboveMin?: boolean;
  /** The largest it takes (inclusive). Absent, no ceiling. */
  max?: number;
  /** Whole numbers only — a count. */
  integer?: boolean;
};

/** The number in `text`, if it is one the rules take. */
export const usableNumber = (text: string, { min, aboveMin = false, max, integer = false }: NumberRules): number | undefined => {
  if (text.trim() === "") return undefined;
  const number = Number(text);
  if (!Number.isFinite(number)) return undefined;
  if (integer && !Number.isInteger(number)) return undefined;
  if (min !== undefined && (aboveMin ? number <= min : number < min)) return undefined;
  if (max !== undefined && number > max) return undefined;
  return number;
};
