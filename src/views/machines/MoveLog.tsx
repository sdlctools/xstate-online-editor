import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

import { Panel } from "../../design-system/components/surfaces";
import { paletteVar } from "../../design-system/theme";
import { factText, type Move } from "./engine";

/** Past this many changed facts a move is a first snapshot: counted, not listed. */
const LIST_AT_MOST = 25;

/**
 * **The move log**, newest first: what sent the facts (a case, a switch, a trace's step), the move (from → to) or
 * the stay, the rule and the action, then the entry and exit actions that fired and the facts that changed. States,
 * rules, actions and facts are code: left to right, monospace.
 */
export default function MoveLog({ log }: { log: readonly Move[] }) {
  const { t } = useTranslation();
  const sourceOf = (m: Move) =>
    m.source.kind === "case"
      ? t("machines.log.sourceCase", { n: m.source.n })
      : m.source.kind === "fact"
        ? t("machines.log.sourceFact", { fact: m.source.fact, value: t(`machines.facts.${factText(m.source.value) as "true" | "false" | "unknown"}`) })
        : t("machines.log.sourceTrace", { trace: m.source.trace, snapshot: m.source.snapshot });
  const code = (theme: Theme) => ({ fontFamily: theme.typography.fontFamilyMonospace });

  return (
    <Panel title={t("machines.log.title")} testId="machine-log">
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {log.length === 0 ? t("machines.log.empty") : t("machines.log.newestFirst")}
      </Typography>
      {log.length > 0 && (
        <Box component="ol" aria-label={t("machines.log.title")} data-testid="machine-log-list" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {log.map((m) => (
            <Box
              component="li"
              key={m.id}
              data-moved={m.moved || undefined}
              sx={(theme) => ({
                px: 1,
                py: 0.75,
                borderBottom: `1px solid ${paletteVar(theme, "divider")}`,
                // A move (not a stay) is marked along its start edge.
                borderInlineStart: `3px solid ${m.moved ? paletteVar(theme, "warning.main") : "transparent"}`,
              })}
            >
              <Typography variant="body2" sx={{ display: "flex", flexWrap: "wrap", columnGap: 1 }}>
                <Box component="span" sx={{ color: "text.secondary" }}>
                  <span dir="auto">{sourceOf(m)}</span>
                </Box>
                <span>
                  {!m.moved && <>{t("machines.log.stays")} </>}
                  <Box component="span" dir="ltr" sx={{ fontWeight: 700 }}>
                    {m.moved ? `${m.from} → ${m.to}` : m.to}
                  </Box>
                </span>
                <span>
                  {t("machines.log.rule")}{" "}
                  <Box component="code" dir="ltr" sx={code}>
                    {m.rule}
                  </Box>
                </span>
                <span>
                  {t("machines.log.action")}{" "}
                  <Box component="code" dir="ltr" sx={code}>
                    {m.action}
                  </Box>
                </span>
              </Typography>
              {m.actions.length > 0 && (
                <Typography variant="caption" component="p" dir="ltr" sx={(theme) => ({ m: 0, color: "secondary.main", ...code(theme) })}>
                  {m.actions.join(" · ")}
                </Typography>
              )}
              {m.changed.length > 0 && m.changed.length < LIST_AT_MOST && (
                <Typography variant="caption" component="p" dir="ltr" sx={(theme) => ({ m: 0, color: "text.secondary", ...code(theme) })}>
                  {m.changed.map((c) => `${c.fact}: ${factText(c.from)} → ${factText(c.to)}`).join(" · ")}
                </Typography>
              )}
              {m.changed.length >= LIST_AT_MOST && (
                <Typography variant="caption" component="p" sx={{ m: 0, color: "text.secondary" }}>
                  {t("machines.log.firstSnapshot", { count: m.changed.length })}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}
