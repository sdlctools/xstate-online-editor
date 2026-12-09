import { Link as RouterLink, useLoaderData, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import { MissState } from "../../design-system/components/states";
import { usePageTitle } from "../main/pageTitle";
import ScreenHeader from "../shared/ScreenHeader";
import type { MachineDef } from "./engine";
import Simulator from "./Simulator";

/**
 * **A machine's page** (`/machines/:machineId`): its simulator. The route's loader brings the machine's generated
 * file (`machineData.ts`, `loadMachine`); an id no machine has is handled here, as a record's page handles a missing
 * record. The page title adds the machine's title ("<title> — Machine — <app>").
 */
export default function MachineMain() {
  const { t } = useTranslation();
  const { machineId } = useParams();
  const def = useLoaderData() as MachineDef | null;
  // Above the early return, with whatever is known.
  usePageTitle(def?.title);

  if (def === null) {
    return (
      <>
        <ScreenHeader title={t("machines.notFound.title")} />
        <MissState backLabel={t("machines.notFound.back")} backLink={{ component: RouterLink, to: "/machines" }} testId="machine-missing">
          {t("machines.notFound.message", { id: machineId })}
        </MissState>
      </>
    );
  }

  const layers = def.rules.layers.map((l) => t("machines.layerRules", { layer: l.id, count: l.rules.length })).join(" · ");
  return (
    <>
      <ScreenHeader
        // A machine's title is data: shown as written.
        title={def.title}
        subtitle={t("machines.summary", { states: def.rules.states.length, layers, facts: def.facts.length })}
      />
      {/* A fresh simulator per machine: its actor, log and player start over. */}
      <Simulator key={def.id} def={def} />
    </>
  );
}
