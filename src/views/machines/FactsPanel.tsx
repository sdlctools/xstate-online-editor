import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { SegmentedToggle } from "../../design-system/components/forms";
import { Panel } from "../../design-system/components/surfaces";
import type { FactValue, NamedFacts } from "./engine";

type FactChoice = "true" | "false" | "unknown";
const choiceOf = (v: FactValue | undefined): FactChoice => (v === true ? "true" : v === false ? "false" : "unknown");
const valueOf = (choice: FactChoice): FactValue => (choice === "true" ? true : choice === "false" ? false : null);

/**
 * **The facts, three ways**: a true / false / unknown switch per named fact the rules read. Setting one sends the
 * changed snapshot to the machine (`FACTS`), which settles at once. A fact's name is code: left to right, monospace.
 */
export default function FactsPanel({
  facts,
  named,
  onSet,
}: {
  facts: readonly string[];
  named: NamedFacts | null;
  onSet: (fact: string, value: FactValue) => void;
}) {
  const { t } = useTranslation();
  const options = (["true", "false", "unknown"] as const).map((value) => ({ value, label: t(`machines.facts.${value}`) }));
  return (
    <Panel title={t("machines.facts.title")} testId="machine-facts">
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {named === null ? t("machines.facts.none") : t("machines.facts.hint")}
      </Typography>
      {named !== null && (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75 }}>
          {facts.map((fact) => (
            <Box component="li" key={fact} sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
              <Typography
                component="span"
                dir="ltr"
                sx={(theme) => ({ flex: "1 1 8rem", minWidth: 0, fontFamily: theme.typography.fontFamilyMonospace, fontSize: 12, overflowWrap: "anywhere" })}
              >
                {fact}
              </Typography>
              <SegmentedToggle
                options={options}
                value={choiceOf(named.facts[fact])}
                onChange={(choice) => onSet(fact, valueOf(choice))}
                ariaLabel={fact}
                testId={`machine-fact-${fact}`}
              />
            </Box>
          ))}
        </Box>
      )}
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {t("machines.facts.stale")}
      </Typography>
    </Panel>
  );
}
