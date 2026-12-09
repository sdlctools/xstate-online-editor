import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import TimeAxis from "./TimeAxis";
import { createTimeScale } from "./timeScale";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const gallery: GalleryModule<PatternSectionId> = {
  section: "timelines",
  title: "TimeAxis",
  demos: [
    {
      name: "Ticks over nine hours with an idle gap",
      render: () => {
        const scale = createTimeScale({
          range: { start: 0, end: 9 * HOUR },
          width: 640,
          gaps: [{ start: HOUR, end: 8 * HOUR }],
          gapWidth: 28,
        });
        return <TimeAxis scale={scale} now={30 * 60_000} nowLabel="Now" locale="en" testId="gallery-axis" />;
      },
    },
    {
      name: "Seconds, no now line",
      render: () => {
        const scale = createTimeScale({ range: { start: 0, end: 120_000 }, width: 640 });
        return <TimeAxis scale={scale} locale="en" testId="gallery-axis-sec" />;
      },
    },
    {
      name: "Days with a gap, in Hebrew — עכשיו",
      render: () => {
        const start = new Date(2026, 10, 1).getTime();
        const scale = createTimeScale({
          range: { start, end: start + 9 * DAY },
          width: 640,
          gaps: [{ start: start + 2 * DAY, end: start + 6 * DAY }],
        });
        return <TimeAxis scale={scale} now={start + 8 * DAY} nowLabel="עכשיו" locale="he" testId="gallery-axis-he" />;
      },
    },
  ],
};

export default gallery;
