import { useState } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { InlineAlert } from "../../../design-system/components/feedback";
import { AnchoredMenu } from "../../../design-system/components/menus";
import CodeEditor, { type Reveal } from "./CodeEditor";
import type { CompileError, Compiled } from "./compile";

/** An entry of the examples menu: its words, and what it puts in the editor. */
export type Example = { id: string; label: string; pick: () => void };

/**
 * **The code pane**: the machine's code in CodeMirror, an examples menu that replaces it, a line saying what
 * compiled (a TypeScript module or a JSON config, and its states), and — when the latest text doesn't compile —
 * the error (the parser's, XState's or the code's own message as written, or the playground's own in words), its
 * line and column as a button that puts the cursor there, and a note that the chart still shows the last machine
 * that compiled.
 */
export default function CodePane({
  code,
  onChange,
  compiled,
  error,
  examples,
}: {
  code: string;
  onChange: (code: string) => void;
  /** The last machine that compiled, if any. */
  compiled: Compiled | null;
  /** The latest text's error, or `null` when it compiled. */
  error: CompileError | null;
  examples: readonly Example[];
}) {
  const { t } = useTranslation();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [reveal, setReveal] = useState<Reveal | undefined>(undefined);

  const message = error === null ? null : error.kind === "raw" ? error.message : t(`machines.playground.errors.${error.kind}`, { module: error.module });
  const place =
    error?.line === undefined
      ? null
      : error.column === undefined
        ? t("machines.playground.code.placeLine", { line: error.line })
        : t("machines.playground.code.place", { line: error.line, column: error.column });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, gap: 1, p: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
          {t("machines.playground.code.title")}
        </Typography>
        {compiled !== null && error === null && (
          <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid="playground-compiled">
            {t(compiled.source === "json" ? "machines.playground.code.compiledJson" : "machines.playground.code.compiledModule", { count: compiled.chart.nodes.length })}
          </Typography>
        )}
        <Box sx={{ flex: 1 }} />
        <Button
          size="small"
          variant="outlined"
          endIcon={<ExpandMoreRoundedIcon />}
          aria-haspopup="menu"
          aria-expanded={menuAnchor !== null}
          onClick={(event) => setMenuAnchor(event.currentTarget)}
          data-testid="playground-examples"
        >
          {t("machines.playground.code.examples")}
        </Button>
        <AnchoredMenu
          anchorEl={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          entries={examples.map((example) => ({ id: example.id, label: example.label, onClick: example.pick }))}
          testId="playground-examples-menu"
        />
      </Box>
      {/* A flex column whose child (ForceLTR's wrapper, which has no height of its own) fills it, so the editor's
          height: 100% resolves and CodeMirror scrolls inside instead of growing past the pane. */}
      <Box
        sx={{
          flex: 1,
          minHeight: { xs: "45vh", md: 0 },
          display: "flex",
          flexDirection: "column",
          "& > *": { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
        }}
      >
        <CodeEditor value={code} onChange={onChange} label={t("machines.playground.code.label")} reveal={reveal} testId="playground-editor" />
      </Box>
      {error !== null && (
        <InlineAlert
          severity="error"
          dense
          title={t("machines.playground.code.errorTitle")}
          testId="playground-error"
          action={
            error.line !== undefined && place !== null ? (
              <Button size="small" color="inherit" onClick={() => setReveal({ line: error.line!, column: error.column, n: (reveal?.n ?? 0) + 1 })}>
                {place}
              </Button>
            ) : undefined
          }
        >
          <Box component="span" dir="auto" sx={{ display: "block", fontFamily: "fontFamilyMonospace", fontSize: 13, overflowWrap: "anywhere" }}>
            {message}
          </Box>
          {compiled !== null && (
            <Box component="span" sx={{ display: "block", mt: 0.5 }}>
              {t("machines.playground.code.lastGood")}
            </Box>
          )}
        </InlineAlert>
      )}
    </Box>
  );
}
