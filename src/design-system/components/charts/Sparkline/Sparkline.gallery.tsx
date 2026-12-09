import type { ReactNode } from "react";
import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import Sparkline from "./Sparkline";

const DAYS = [3, 5, 2, 8, 6, 4, 9, 12, 7, 5, 6, 10, 14, 9, 8, 11, 6, 4, 7, 9, 13, 15, 10, 8, 6, 9, 12, 7, 5, 11];
const EN = { rise: "Rising", fall: "Falling", flat: "Flat" };
const HE = { rise: "במגמת עלייה", fall: "במגמת ירידה", flat: "ללא שינוי" };

const box = (node: ReactNode) => <Box sx={{ maxWidth: 320 }}>{node}</Box>;

const gallery: GalleryModule = {
  section: "charts",
  title: "Sparkline",
  demos: [
    { name: "Neutral — rising (said in words)", render: () => box(<Sparkline values={DAYS} label="Orders per day" directionLabels={EN} testId="gallery-sparkline-neutral" />) },
    { name: "Good tone", render: () => box(<Sparkline values={DAYS} tone="good" label="Sign-ups per day" directionLabels={EN} testId="gallery-sparkline-good" />) },
    {
      name: "Bad tone — falling",
      render: () => box(<Sparkline values={[...DAYS].reverse()} tone="bad" label="Visits per day" directionLabels={EN} testId="gallery-sparkline-bad" />),
    },
    { name: "Hebrew words", render: () => box(<Sparkline values={DAYS} label="הזמנות ליום" directionLabels={HE} testId="gallery-sparkline-he" />) },
    { name: "All zero — flat", render: () => box(<Sparkline values={[0, 0, 0, 0]} label="Refunds per day" directionLabels={EN} testId="gallery-sparkline-zero" />) },
    { name: "Nothing yet", render: () => box(<Sparkline values={[]} label="No data" directionLabels={EN} testId="gallery-sparkline-empty" />) },
  ],
};

export default gallery;
