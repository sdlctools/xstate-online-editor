import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import { Link as RouterLink } from "react-router";
import { useTranslation } from "react-i18next";

import { CardGrid, IconCard } from "../../design-system/components/cards";
import { EmptyState } from "../../design-system/components/states";
import ScreenHeader from "../shared/ScreenHeader";
import { MACHINES } from "./machineData";

/**
 * **The Machines page** (`/machines`, the sidebar's Machines folder itself): a card per machine the build found
 * (`generated/index.json`), its title and counts, opening its simulator.
 */
export default function MachinesMain() {
  const { t } = useTranslation();
  return (
    <>
      <ScreenHeader title={t("pages.machines")} subtitle={t("machines.intro")} />
      {MACHINES.length === 0 ? (
        <EmptyState testId="machines-empty">{t("machines.none")}</EmptyState>
      ) : (
        <CardGrid size="comfortable" ariaLabel={t("machines.listLabel")} testId="machines-grid">
          {MACHINES.map((machine) => (
            <IconCard
              key={machine.id}
              icon={<AccountTreeRoundedIcon />}
              // A machine's title is data: shown as written.
              label={<span dir="auto">{machine.title}</span>}
              description={t("machines.counts", {
                states: machine.states,
                rules: machine.rules,
                cases: machine.cases,
                traces: machine.traces,
              })}
              link={{ component: RouterLink, to: `/machines/${machine.id}` }}
              testId={`machine-card-${machine.id}`}
            />
          ))}
        </CardGrid>
      )}
    </>
  );
}
