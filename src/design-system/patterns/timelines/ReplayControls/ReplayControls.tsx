import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { useTheme } from "@mui/material/styles";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import SkipNextRounded from "@mui/icons-material/SkipNextRounded";
import SkipPreviousRounded from "@mui/icons-material/SkipPreviousRounded";

import { SelectField, SliderField } from "../../../components/forms";
import { IconAction } from "../../../components/toolbars";
import { formatTick, type TimeInterval } from "../TimeAxis/timeScale";
import useReplayClock from "./useReplayClock";

export type ReplayControlsProps = {
  /** The recorded stretch, epoch ms. */
  range: TimeInterval;
  /** The replay clock (controlled). */
  value: number;
  onChange: (t: number) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  /** Replayed milliseconds per real one. */
  speed: number;
  onSpeedChange: (speed: number) => void;
  /** The speed picker's choices. Default `[1, 10, 60, 600]`. */
  speeds?: readonly number[];
  /** The buttons' and fields' words — every one an accessible name. */
  labels: { play: string; pause: string; speed: string; position: string; toStart: string; toEnd: string };
  /** The language the position is worded in (BCP 47; a screen passes `i18n.language`). */
  locale: string;
  testId: string;
};

/** Nice steps for the scrubber's arrow keys, as the time axis has them. */
const NICE_STEPS = [
  1_000, 5_000, 10_000, 15_000, 30_000, 60_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 10_800_000, 21_600_000,
  43_200_000, 86_400_000,
];

/**
 * **Play back recorded time** — to start, play/pause, to end, a scrubber and
 * a speed picker, from `IconAction`, `SliderField` and `SelectField`, the
 * clock driven by {@link useReplayClock}. The position reads as the replay
 * clock (`formatTick` in `locale`).
 *
 * Direction: the timelines here run from the inline start, so under RTL the
 * scrubber (MUI's slider follows the theme) and the to-start / to-end icons
 * mirror with them — to start points at where time begins. Play and pause do
 * not: they are media symbols, read the same in every language (Material's
 * bidirectionality guidance).
 */
function ReplayControls({
  range,
  value,
  onChange,
  playing,
  onPlayingChange,
  speed,
  onSpeedChange,
  speeds = [1, 10, 60, 600],
  labels,
  locale,
  testId,
}: ReplayControlsProps) {
  const theme = useTheme();
  useReplayClock({ range, value, onChange, playing, onPlayingChange, speed });
  const span = range.end - range.start;
  const tickStep = span > 86_400_000 ? 86_400_000 : span > 3_600_000 ? 3_600_000 : 60_000;
  // A real step for the slider's arrow keys: a nice step of about
  // range / 200, and never under a second.
  const sliderStep = NICE_STEPS.find((s) => s >= span / 200) ?? NICE_STEPS[NICE_STEPS.length - 1];
  const position = formatTick(value, tickStep, locale);
  const mirrored = theme.direction === "rtl" ? { transform: "scaleX(-1)" } : undefined;
  return (
    <Stack direction="row" data-testid={testId} sx={{ gap: 1, alignItems: "flex-end", flexWrap: "wrap" }}>
      <IconAction label={labels.toStart} onClick={() => onChange(range.start)} testId={`${testId}-to-start`}>
        <SkipPreviousRounded fontSize="small" sx={mirrored} />
      </IconAction>
      <IconAction label={playing ? labels.pause : labels.play} onClick={() => onPlayingChange(!playing)} testId={`${testId}-play`}>
        {playing ? <PauseRounded fontSize="small" /> : <PlayArrowRounded fontSize="small" />}
      </IconAction>
      <IconAction label={labels.toEnd} onClick={() => onChange(range.end)} testId={`${testId}-to-end`}>
        <SkipNextRounded fontSize="small" sx={mirrored} />
      </IconAction>
      <Box sx={{ flex: 1, minWidth: 160 }}>
        <SliderField
          label={labels.position}
          value={value}
          onChange={onChange}
          min={range.start}
          max={range.end}
          step={sliderStep}
          valueLabel={<span dir="auto">{position}</span>}
          valueText={position}
          testId={`${testId}-position`}
        />
      </Box>
      <SelectField
        label={labels.speed}
        value={String(speed)}
        onChange={(next) => onSpeedChange(Number(next))}
        options={speeds.map((s) => ({ value: String(s), label: `${s}×` }))}
        testId={`${testId}-speed`}
      />
    </Stack>
  );
}

export default ReplayControls;
