import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import { StateBadge } from "../../feedback";
import StatTile from "./StatTile";

const grid = { display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" } as const;

const DAYS = [24, 31, 18, 40, 22, 9, 12, 35, 41, 28, 19, 25, 30, 14, 8, 26, 33, 21, 17, 29, 38, 22, 11, 7, 19, 27, 16, 12, 20, 9];
const EN = { rise: "Rising", fall: "Falling", flat: "Flat" };
const HE = { rise: "במגמת עלייה", fall: "במגמת ירידה", flat: "ללא שינוי" };

const gallery: GalleryModule = {
  section: "cards",
  title: "StatTile",
  demos: [
    {
      name: "Figures only",
      render: () => (
        <Box sx={grid}>
          <StatTile label="Plans" value="1" testId="gallery-stat-plans" />
          <StatTile label="Attempts" value="9" testId="gallery-stat-attempts" />
          <StatTile label="Time spent" value="1 h 33 m" testId="gallery-stat-time" />
        </Box>
      ),
    },
    {
      name: "With a breakdown, each opening its rows",
      render: () => (
        <Box sx={grid}>
          <StatTile
            label="Jobs"
            value="7"
            detail={
              <>
                <StateBadge state="done" label="5 succeeded" variant="text" testId="gallery-stat-jobs-done" />
                <StateBadge state="failed" label="2 failed" variant="text" testId="gallery-stat-jobs-failed" />
              </>
            }
            onOpen={() => {}}
            testId="gallery-stat-jobs"
          />
          <StatTile
            label="Reviews"
            value="7"
            detail={
              <>
                <StateBadge state="done" label="5 approved" variant="text" testId="gallery-stat-rev-a" />
                <StateBadge state="waiting" label="2 waiting" variant="text" testId="gallery-stat-rev-w" />
              </>
            }
            link={{ href: "#reviews" }}
            testId="gallery-stat-reviews"
          />
        </Box>
      ),
    },
    {
      name: "With a change and a trend",
      render: () => (
        <Box sx={grid}>
          <StatTile
            label="Orders"
            value="3,596"
            change={{ percent: -14.6, label: "against the previous 30 days" }}
            detail="Last 30 days: 2026-10-12 to 2026-11-10"
            trend={{ values: DAYS, label: "Orders per day", directionLabels: EN }}
            testId="gallery-stat-orders"
          />
          <StatTile
            label="Failed payments"
            value="128"
            change={{ percent: -31, label: "against the previous 30 days", riseIsGood: false }}
            trend={{ values: [...DAYS].reverse(), label: "Failed payments per day", directionLabels: EN }}
            onOpen={() => {}}
            testId="gallery-stat-failed"
          />
          <StatTile
            label="Sign-ups"
            value="10,624,098"
            change={{ percent: 93, label: "against the previous 30 days" }}
            trend={{ values: [...DAYS].sort((a, b) => a - b), label: "Sign-ups per day", directionLabels: EN }}
            testId="gallery-stat-signups"
          />
        </Box>
      ),
    },
    {
      name: "Never measured — not a 0",
      render: () => (
        <Box sx={grid}>
          <StatTile label="Visits" value={null} unmeasured="Not collected" trend={{ values: [], label: "Visits per day", directionLabels: EN }} testId="gallery-stat-none" />
        </Box>
      ),
    },
    {
      name: "A line of detail, a long label",
      render: () => (
        <Box sx={grid}>
          <StatTile label="Requests answered by a person rather than a rule" value="51" detail="12 by a rule" testId="gallery-stat-long" />
        </Box>
      ),
    },
    {
      name: "Hebrew",
      render: () => (
        <Box sx={grid}>
          <StatTile label="הזמנות" value="9" detail="9 נמסרו" onOpen={() => {}} testId="gallery-stat-he" />
          <StatTile
            label="הרשמות"
            value="1,204"
            change={{ percent: 8, label: "לעומת 30 הימים הקודמים" }}
            trend={{ values: [...DAYS].sort((a, b) => a - b), label: "הרשמות ליום", directionLabels: HE }}
            testId="gallery-stat-he-trend"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
