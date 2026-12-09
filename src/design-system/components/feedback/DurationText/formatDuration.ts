type Unit = "day" | "hour" | "minute" | "second";

const formatters = new Map<string, Intl.NumberFormat>();

/** One amount in its unit, in the language's own narrow unit word (`4m`, `4 דק׳`) — CLDR's, cached per language. */
const amount = (locale: string, unit: Unit, value: number, padded = false): string => {
  const key = `${locale}|${unit}|${padded}`;
  let format = formatters.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "narrow",
      minimumIntegerDigits: padded ? 2 : 1,
      maximumFractionDigits: 0,
    });
    formatters.set(key, format);
  }
  return format.format(value);
};

/**
 * **An elapsed time in words** — two units at most, worded by the language
 * (`locale`, a BCP 47 tag the screen passes: `i18n.language`) through
 * `Intl.NumberFormat`'s narrow units: in English `"0s"`, `"45s"`, `"4m 12s"`,
 * `"1h 03m"`, `"2d 4h"`; in Hebrew `"4 דק׳ 12 שנ׳"`. Under a second and
 * negative are zero seconds; seconds are dropped from an hour up, and minutes
 * are zero-padded after hours. Pure, so a test can hold it to a table.
 */
export function formatDuration(ms: number, locale: string): string {
  const totalSeconds = Number.isFinite(ms) && ms >= 1000 ? Math.floor(ms / 1000) : 0;
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return hours > 0 ? `${amount(locale, "day", days)} ${amount(locale, "hour", hours)}` : amount(locale, "day", days);
  if (hours > 0) return `${amount(locale, "hour", hours)} ${amount(locale, "minute", minutes, true)}`;
  if (minutes > 0) return `${amount(locale, "minute", minutes)} ${amount(locale, "second", seconds)}`;
  return amount(locale, "second", seconds);
}
