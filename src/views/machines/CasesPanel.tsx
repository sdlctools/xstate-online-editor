import { useMemo, useState } from "react";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import RemoveCircleOutlineRoundedIcon from "@mui/icons-material/RemoveCircleOutlineRounded";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { SearchField } from "../../design-system/components/forms";
import { PickerList, type PickerItem } from "../../design-system/components/lists";
import { Panel } from "../../design-system/components/surfaces";
import { agrees, type MachineCase, type MachineDef } from "./engine";

/**
 * **The cases** (`cases.json`): each with whether the browser's evaluator agrees with jq's recorded answer — ✓, ✗
 * (and on which fields), or not this machine's — and a filter by name. Picking one sends its facts to the machine.
 */
export default function CasesPanel({ def, picked, onPick }: { def: MachineDef; picked: number | null; onPick: (c: MachineCase) => void }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState("");
  const results = useMemo(() => def.cases.map((c) => agrees(def, c)), [def]);
  const supported = def.cases.filter((c) => c.supported).length;
  const agreed = results.filter((r) => r?.ok === true).length;

  const items: PickerItem[] = def.cases
    .map((c, i) => ({ c, r: results[i] }))
    .filter(({ c }) => c.name.toLowerCase().includes(filter.trim().toLowerCase()))
    .map(({ c, r }) => {
      const ok = r !== null && r.ok && r.refOk;
      return {
        id: String(c.n),
        label: `${c.n}. ${c.name}`,
        disabled: !c.supported,
        icon:
          r === null ? (
            <RemoveCircleOutlineRoundedIcon fontSize="small" sx={{ color: "text.disabled" }} />
          ) : ok ? (
            <CheckCircleRoundedIcon fontSize="small" sx={{ color: "success.main" }} />
          ) : (
            <CancelRoundedIcon fontSize="small" sx={{ color: "error.main" }} />
          ),
        // The badge is a picture; its meaning is in the words under the name.
        caption:
          r === null
            ? `${t("machines.cases.unsupported")}: ${c.why ?? ""}`
            : ok
              ? t("machines.cases.agrees")
              : r.bad.length > 0
                ? t("machines.cases.differsOn", { fields: r.bad.join(", ") })
                : t("machines.cases.differsFromReference"),
      };
    });

  return (
    <Panel title={t("machines.cases.title")} testId="machine-cases">
      <Typography sx={{ color: "text.secondary" }} data-testid="machine-cases-agreement">
        {t("machines.cases.agreement", { agreed, supported })}
      </Typography>
      <SearchField
        placeholder={t("machines.cases.filter")}
        value={filter}
        onChange={setFilter}
        clearLabel={t("machines.cases.clearFilter")}
        fullWidth
        testId="machine-cases-filter"
      />
      {items.length === 0 ? (
        <Typography sx={{ color: "text.secondary" }}>{t("machines.cases.empty")}</Typography>
      ) : (
        <PickerList
          items={items}
          value={picked === null ? undefined : String(picked)}
          onChange={(id) => {
            const c = def.cases.find((x) => String(x.n) === id);
            if (c?.supported) onPick(c);
          }}
          ariaLabel={t("machines.cases.listLabel")}
          maxHeight={520}
          testId="machine-cases-list"
        />
      )}
    </Panel>
  );
}
