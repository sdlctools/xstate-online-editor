import { describe, expect, it } from "vitest";

import { fillOperatorPlaceholders, legalPagesConfigured, missingOperatorVariables, operatorValue, unknownSiteVariables } from "./siteOperator";

/*
  The site's operator: the legal pages' placeholder, filled from the build's
  `SITE_*` variables — and the one predicate that decides whether a build has
  the pages at all. Ported from the chess app's.
*/

const ENV = {
  SITE_PRIVACY_EMAIL: "privacy@example.org",
  SITE_PRIVACY_EMAIL_HE: "privacy-he@example.org",
};

describe("legalPagesConfigured — whether a build has the legal pages", () => {
  it("is true with the privacy address, whatever the languages' own", () => {
    expect(legalPagesConfigured(ENV)).toBe(true);
    expect(legalPagesConfigured({ SITE_PRIVACY_EMAIL: "privacy@example.org" })).toBe(true);
    expect(missingOperatorVariables(ENV)).toEqual([]);
  });

  it("is false with nothing set — a fresh clone, a plain local run — and blank counts as none", () => {
    expect(legalPagesConfigured({})).toBe(false);
    expect(legalPagesConfigured({ SITE_PRIVACY_EMAIL: "  ", SITE_PRIVACY_EMAIL_HE: "" })).toBe(false);
    expect(legalPagesConfigured({ VITE_SOMETHING: "x" })).toBe(false);
    expect(missingOperatorVariables({})).toEqual(["SITE_PRIVACY_EMAIL"]);
  });

  it("fails a half-configured operator: a language's own address with no plain one to fall back to", () => {
    expect(() => legalPagesConfigured({ SITE_PRIVACY_EMAIL_HE: "privacy-he@example.org" })).toThrow(
      /half configured: SITE_PRIVACY_EMAIL is unset/,
    );
    expect(() => legalPagesConfigured({ SITE_PRIVACY_EMAIL: " ", SITE_PRIVACY_EMAIL_HE: "privacy-he@example.org" })).toThrow(/half configured/);
  });

  it("asks for no name or postal address", () => {
    expect(legalPagesConfigured({ SITE_OPERATOR_NAME: "Ada Example", SITE_OPERATOR_ADDRESS: "1 Example Street" })).toBe(false);
  });
});

describe("operatorValue — a value in a language", () => {
  it("takes the language's own variable first, then the plain one", () => {
    expect(operatorValue(ENV, "PRIVACY_EMAIL", "he")).toBe("privacy-he@example.org");
    expect(operatorValue(ENV, "PRIVACY_EMAIL", "en")).toBe("privacy@example.org");
    expect(operatorValue({ SITE_PRIVACY_EMAIL: "privacy@example.org" }, "PRIVACY_EMAIL", "he")).toBe("privacy@example.org");
  });

  it("never reads a language variable for English", () => {
    expect(operatorValue({ ...ENV, SITE_PRIVACY_EMAIL_EN: "other@example.org" }, "PRIVACY_EMAIL", "en")).toBe("privacy@example.org");
  });

  it("reads any language the same way — a new one needs no edit", () => {
    expect(operatorValue({ ...ENV, SITE_PRIVACY_EMAIL_FR: "vie-privee@example.org" }, "PRIVACY_EMAIL", "fr")).toBe("vie-privee@example.org");
  });
});

describe("unknownSiteVariables — a SITE_* variable the build reads none of (it warns)", () => {
  it("is none for the privacy address and each language's own, of the languages the app has", () => {
    expect(unknownSiteVariables(ENV, ["en", "he"], "en")).toEqual([]);
    expect(unknownSiteVariables({ ...ENV, SITE_PRIVACY_EMAIL_FR: "a@b.c" }, ["en", "he", "fr"], "en")).toEqual([]);
  });

  it("names a typo, a language the app has not got, and the default language's own", () => {
    const env = { ...ENV, SITE_PRIVACY_EMAIL_HEB: "x", SITE_PRIVACY_EMAIL_FR: "x", SITE_PRIVACY_EMAIL_EN: "x", SITE_PRIVCY_EMAIL: "x" };
    expect(unknownSiteVariables(env, ["en", "he"], "en")).toEqual([
      "SITE_PRIVACY_EMAIL_EN",
      "SITE_PRIVACY_EMAIL_FR",
      "SITE_PRIVACY_EMAIL_HEB",
      "SITE_PRIVCY_EMAIL",
    ]);
  });

  it("names a name or postal address variable, which the pages do not read", () => {
    const env = { ...ENV, SITE_OPERATOR_NAME: "Ada", SITE_OPERATOR_ADDRESS: "1 Example Street" };
    expect(unknownSiteVariables(env, ["en", "he"], "en")).toEqual(["SITE_OPERATOR_ADDRESS", "SITE_OPERATOR_NAME"]);
  });

  it("leaves out a blank one, which is unset, and anything not SITE_*", () => {
    expect(unknownSiteVariables({ ...ENV, SITE_PRIVACY_EMAIL_FR: " ", VITE_DEV_PORT: "5173" }, ["en", "he"], "en")).toEqual([]);
  });
});

describe("fillOperatorPlaceholders — a document as the build compiles it", () => {
  it("fills every placeholder in the file's language", () => {
    expect(fillOperatorPlaceholders("Write to **%PRIVACY_EMAIL%**.", ENV, "en")).toBe("Write to **privacy@example.org**.");
    expect(fillOperatorPlaceholders("**%PRIVACY_EMAIL%**", ENV, "he")).toBe("**privacy-he@example.org**");
  });

  it("leaves a text without placeholders as it is — a 50% or a lone % too", () => {
    expect(fillOperatorPlaceholders("50% of 100%, and 100 % more", ENV, "en")).toBe("50% of 100%, and 100 % more");
  });

  it("puts a value in as text: MDX's { and < escaped, Markdown kept", () => {
    expect(fillOperatorPlaceholders("%PRIVACY_EMAIL%", { SITE_PRIVACY_EMAIL: "A {b} <c> \\d *e*" }, "en")).toBe("A \\{b\\} \\<c\\> \\\\d *e*");
  });

  it("throws on a placeholder it does not know — a name, an address — or one with no value", () => {
    expect(() => fillOperatorPlaceholders("%PRIVACY_EMAL%", ENV, "en")).toThrow(/%PRIVACY_EMAL% is no placeholder/);
    expect(() => fillOperatorPlaceholders("%OPERATOR_NAME%", ENV, "en")).toThrow(/%OPERATOR_NAME% is no placeholder/);
    expect(() => fillOperatorPlaceholders("%PRIVACY_EMAIL%", {}, "en")).toThrow(/SITE_PRIVACY_EMAIL is unset/);
  });
});
