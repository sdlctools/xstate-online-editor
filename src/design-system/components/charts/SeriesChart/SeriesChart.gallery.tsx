import type { GalleryModule } from "../../../gallery/types";
import SeriesChart from "./SeriesChart";

/** A figure that grows, is cut back, and grows again. */
const GROWTH = Array.from({ length: 120 }, (_, i) => (i < 80 ? 20_000 + i * 2_400 : 40_000 + (i - 80) * 2_000));
const STEADY = Array.from({ length: 40 }, (_, i) => 30_000 + i * 3_100);

const gallery: GalleryModule = {
  section: "charts",
  title: "SeriesChart",
  demos: [
    {
      name: "Grows steadily, its end marked",
      render: () => (
        <SeriesChart
          values={STEADY}
          label="Queue length, step by step"
          description="Grew from 30,000 to 150,900 over 40 steps."
          endLabel="At the end"
          pointTitle={(i, v) => `Step ${i + 1} · ${v.toLocaleString()}`}
          testId="gallery-series-steady"
        />
      ),
    },
    {
      name: "A peak before the end, in a series colour",
      render: () => <SeriesChart values={GROWTH} label="Queue length, step by step" peakLabel="Peak" endLabel="At the end" slot={1} height={200} testId="gallery-series-peak" />,
    },
    {
      name: "Hebrew words",
      render: () => <SeriesChart values={GROWTH} label="אורך התור, צעד אחר צעד" peakLabel="שיא" endLabel="בסוף" slot={2} testId="gallery-series-he" />,
    },
    { name: "One value", render: () => <SeriesChart values={[42_000]} label="One step" testId="gallery-series-one" /> },
    { name: "Nothing yet", render: () => <SeriesChart values={[]} label="No steps" testId="gallery-series-empty" /> },
  ],
};

export default gallery;
