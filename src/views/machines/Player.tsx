import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import FirstPageRoundedIcon from "@mui/icons-material/FirstPageRounded";
import NavigateBeforeRoundedIcon from "@mui/icons-material/NavigateBeforeRounded";
import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import { useTranslation } from "react-i18next";

import { SelectField } from "../../design-system/components/forms";
import { Panel } from "../../design-system/components/surfaces";
import { IconAction } from "../../design-system/components/toolbars";
import { ForceLTR } from "../../design-system/theme";
import type { MachineTrace } from "./engine";

/**
 * **The trace player**: pick one of the shadow driver's traces, then first / back / play-pause / forward over its
 * snapshots (each step replays snapshots 1..i in a fresh actor, so stepping back is replaying less). The controls are a
 * player's: left to right whatever the language (`ForceLTR`). A trace's id is data.
 */
export default function Player({
  traces,
  trace,
  step,
  playing,
  onPick,
  onGo,
  onPlayingChange,
}: {
  traces: readonly MachineTrace[];
  trace: MachineTrace | null;
  step: number;
  playing: boolean;
  onPick: (id: string) => void;
  onGo: (step: number) => void;
  onPlayingChange: (playing: boolean) => void;
}) {
  const { t } = useTranslation();
  const count = trace?.snapshots.length ?? 0;
  return (
    <Panel title={t("machines.player.title")} testId="machine-player">
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <SelectField
          label={t("machines.player.trace")}
          value={trace?.id ?? ""}
          onChange={onPick}
          emptyOption={t("machines.player.noTrace")}
          options={traces.map((x) => ({ value: x.id, label: t("machines.player.traceOption", { id: x.id, count: x.snapshots.length }) }))}
          optionDir="ltr"
          testId="machine-player-trace"
        />
        {trace !== null && (
          <>
            <ForceLTR>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <IconAction label={t("machines.player.first")} onClick={() => onGo(0)} disabled={step <= 0} testId="machine-player-first">
                  <FirstPageRoundedIcon />
                </IconAction>
                <IconAction label={t("machines.player.back")} onClick={() => onGo(step - 1)} disabled={step <= 0} testId="machine-player-back">
                  <NavigateBeforeRoundedIcon />
                </IconAction>
                <IconAction
                  label={playing ? t("machines.player.pause") : t("machines.player.play")}
                  onClick={() => onPlayingChange(!playing)}
                  color="primary"
                  testId="machine-player-play"
                >
                  {playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
                </IconAction>
                <IconAction
                  label={t("machines.player.forward")}
                  onClick={() => onGo(step + 1)}
                  disabled={step >= count - 1}
                  testId="machine-player-forward"
                >
                  <NavigateNextRoundedIcon />
                </IconAction>
              </Box>
            </ForceLTR>
            <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid="machine-player-position">
              {t("machines.player.position", { step: step + 1, count })}
            </Typography>
          </>
        )}
      </Box>
    </Panel>
  );
}
