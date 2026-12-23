import { useId, type ReactNode } from "react";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { monospaceOf, paletteVar } from "../../../design-system/theme";
import { branchOf, changeOf, childBefore, childPath, keysOf, leafOf, needsQuotes, trimmed, type Before, type Branch } from "./valueTreeModel";

export type ValueTreeProps = {
  /** An object or a list, with something in it. */
  branch: Branch;
  /** What it was before the last event: what differs is marked. Absent, nothing is. */
  before?: Before;
  /** The tree's accessible name ("The context"). */
  label: string;
  /** The places opened (`childPath`): objects, lists and long texts. Its host's, so they outlive the values and the tree. */
  open: ReadonlySet<string>;
  onOpen: (open: ReadonlySet<string>) => void;
  /** The root list's test id; the row at a place is `<testId><path>` (`tree/roles/planner`). */
  testId: string;
};

/** The chevron's box: a key that opens nothing starts where the others do. */
const CHEVRON_PX = 20;
/** A row of one line: a key's button is as tall. */
const ROW_PX = 30;

/**
 * **A value as rows of keys and values**: an object or a list says what is in it until its key opens it, then its own
 * rows stand under it, a step in; a long text is trimmed, with a button for the rest. What differs from `before` has a
 * bar at its start and a word at its end ("changed", "new"): on the value itself, and on the closed ones it is in.
 *
 * The rows mirror with the page; a key is always left to right, a text by its own letters. A plain value that is no text
 * is in the code's letters, an empty one said in words, and a text that reads as one of them is in quotes
 * (`valueTreeModel.ts`).
 *
 * From agentic-state's `userapp/src/views/instances/ValueTree.tsx` (idea 53 there), whose rows are its `KeyValueList`.
 * Here the key itself is the button, a value opened takes the whole width under its key (a deep one still fits a narrow
 * window), and what is open is the host's.
 */
export default function ValueTree({ branch, before, label, open, onOpen, testId }: ValueTreeProps) {
  const { t } = useTranslation();
  const { direction, transitions } = useTheme();
  const id = useId();
  const flip = (path: string) => {
    const next = new Set(open);
    if (!next.delete(path)) next.add(path);
    onOpen(next);
  };

  const faded = (words: ReactNode) => (
    <Box component="span" sx={{ color: "text.secondary", fontStyle: "italic" }}>
      {words}
    </Box>
  );

  const inBrief = (inner: Branch) => {
    if (inner.entries.length === 0) return faded(t(`machines.context.empty.${inner.kind}`));
    if (inner.kind === "list") return faded(t("machines.context.items", { count: inner.entries.length }));
    const { shown, more } = keysOf(inner);
    return (
      <Box component="span" dir="ltr" sx={{ color: "text.secondary", fontFamily: monospaceOf, fontSize: 13 }}>
        {shown.join(" · ")}
        {more > 0 && ` · +${more}`}
      </Box>
    );
  };

  const plain = (value: unknown, path: string, key: string) => {
    const { kind, text } = leafOf(value);
    if (kind !== "text") {
      return (
        <Box component="span" dir="ltr" data-kind={kind} sx={{ fontFamily: monospaceOf, fontSize: 13, color: kind === "null" || kind === "undefined" ? "text.secondary" : "info.main" }}>
          {text}
        </Box>
      );
    }
    if (text === "") return faded(t("machines.context.empty.text"));
    const cut = trimmed(text);
    const whole = open.has(path);
    const words = cut.more === 0 ? null : whole ? t("machines.context.less") : t("machines.context.more", { count: cut.more });
    return (
      <Box sx={{ minWidth: 0, maxWidth: "80ch" }}>
        <Box component="span" dir="auto" data-kind="text" sx={{ whiteSpace: "pre-wrap", unicodeBidi: "isolate" }}>
          {needsQuotes(text) ? `"${text}"` : whole || cut.more === 0 ? text : `${cut.shown}…`}
        </Box>
        {words !== null && (
          <Box>
            <Button size="small" variant="text" aria-label={`${words}: ${key}`} aria-expanded={whole} onClick={() => flip(path)} sx={{ px: 0.5, py: 0, minWidth: 0 }}>
              {words}
            </Button>
          </Box>
        )}
      </Box>
    );
  };

  const level = (of: Branch, was: Before, path: string, name: string): ReactNode => (
    <Box
      component="dl"
      aria-label={name}
      data-testid={path === "" ? testId : undefined}
      sx={{ m: 0, minWidth: 0, display: "grid", gridTemplateColumns: "fit-content(45%) minmax(0, 1fr)", columnGap: 1.5 }}
    >
      {of.entries.map(([key, value]) => {
        const at = childPath(path, key);
        const inner = branchOf(value);
        const opens = inner !== null && inner.entries.length > 0;
        const isOpen = opens && open.has(at);
        const earlier = childBefore(was, of, key);
        const change = changeOf(earlier, value);
        // Open, what changed in it says so itself.
        const mark = change.own ?? (change.inside && !isOpen ? "changed" : null);
        const keyWords = (
          <Box component="span" dir="ltr" sx={{ fontFamily: monospaceOf, fontSize: 13, fontWeight: 600, lineHeight: "20px", overflowWrap: "anywhere", textAlign: "start" }}>
            {key}
          </Box>
        );
        return (
          <Box
            key={key}
            data-testid={`${testId}${at}`}
            data-change={mark ?? undefined}
            sx={(theme) => ({
              display: "grid",
              gridTemplateColumns: "subgrid",
              gridColumn: "1 / -1",
              alignItems: "start",
              // (`sx` reads a palette name for a whole border's colour only.)
              borderBlockStart: `1px solid ${paletteVar(theme, "divider")}`,
              borderInlineStart: `3px solid ${mark === null ? "transparent" : paletteVar(theme, "primary.main")}`,
              ...(path === "" && { "&:first-of-type": { borderBlockStartColor: "transparent" } }),
            })}
          >
            <Typography component="dt" variant="body2" sx={{ minWidth: 0 }}>
              {opens ? (
                <ButtonBase
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? `${id}${at}` : undefined}
                  onClick={() => flip(at)}
                  sx={{ display: "flex", justifyContent: "flex-start", alignItems: "center", minHeight: ROW_PX, maxWidth: "100%", borderRadius: 0.5, paddingInlineEnd: 0.5, "&:hover": { bgcolor: "action.hover" } }}
                >
                  <ChevronRightRounded
                    aria-hidden
                    sx={{ fontSize: CHEVRON_PX, flexShrink: 0, color: "text.secondary" }}
                    // Inline, so the mirroring leaves it be: closed it points the way the text runs, open down.
                    style={{ transform: isOpen ? "rotate(90deg)" : direction === "rtl" ? "scaleX(-1)" : "none", transition: transitions.create("transform", { duration: 150 }) }}
                  />
                  {keyWords}
                </ButtonBase>
              ) : (
                <Box sx={{ display: "flex", alignItems: "center", minHeight: ROW_PX, paddingInlineStart: `${CHEVRON_PX}px`, paddingInlineEnd: 0.5 }}>{keyWords}</Box>
              )}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0, py: "5px", lineHeight: "20px", minHeight: ROW_PX, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.5, overflowWrap: "anywhere" }}>
              {inner !== null ? inBrief(inner) : plain(value, at, key)}
              {mark !== null && (
                <Typography component="span" variant="caption" sx={{ fontWeight: 700, lineHeight: "inherit", color: "primary.main", whiteSpace: "nowrap" }}>
                  {t(`machines.context.marks.${mark}`)}
                </Typography>
              )}
            </Typography>
            {isOpen && (
              <Box component="dd" id={`${id}${at}`} sx={{ gridColumn: "1 / -1", m: 0, marginInlineStart: 1.5, minWidth: 0 }}>
                {level(inner, earlier, at, key)}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );

  return level(branch, before, "", label);
}
