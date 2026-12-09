import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import type { Decision } from "./engine";

/**
 * **The decision line**: the state the machine is in, then f(F) — the action, who takes it, the exit code, the rule
 * that decided, and the reason (prose, from the case's texts: `dir="auto"`). Ids and codes are code: left to right.
 */
export default function DecisionLine({ state, decision }: { state: string; decision: Decision | null }) {
  const { t } = useTranslation();
  const fields: { key: string; label: string; value: string }[] = [
    { key: "state", label: t("machines.decision.state"), value: state },
    ...(decision === null
      ? []
      : [
          { key: "action", label: t("machines.decision.action"), value: decision.action },
          { key: "who", label: t("machines.decision.who"), value: decision.who },
          { key: "code", label: t("machines.decision.code"), value: String(decision.code) },
          { key: "rule", label: t("machines.decision.rule"), value: decision.rule },
        ]),
  ];
  return (
    <Box
      component="section"
      aria-label={t("machines.decision.title")}
      data-testid="machine-decision"
      sx={{ p: 1.5, borderRadius: 1, bgcolor: "background.sunken", display: "grid", gap: 0.5 }}
    >
      <Box component="dl" sx={{ m: 0, display: "flex", flexWrap: "wrap", columnGap: 2, rowGap: 0.5 }}>
        {fields.map((f) => (
          <Box key={f.key} sx={{ display: "flex", gap: 0.75, alignItems: "baseline" }}>
            <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
              {f.label}
            </Typography>
            <Typography
              component="dd"
              dir="ltr"
              data-testid={`machine-decision-${f.key}`}
              sx={(theme) => ({ m: 0, fontWeight: 700, fontFamily: f.key === "state" ? undefined : theme.typography.fontFamilyMonospace })}
            >
              {f.value}
            </Typography>
          </Box>
        ))}
      </Box>
      {decision !== null && decision.reason !== "" && (
        <Typography variant="body2" data-testid="machine-decision-reason">
          <Box component="span" sx={{ color: "text.secondary", marginInlineEnd: 0.75 }}>
            {t("machines.decision.reason")}
          </Box>
          <span dir="auto">{decision.reason}</span>
        </Typography>
      )}
    </Box>
  );
}
