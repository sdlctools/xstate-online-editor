import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import ChangesStrip, { type ChangesStripProps } from "./ChangesStrip";

const noop = () => {};

const EN: ChangesStripProps = {
  title: "Unsaved changes",
  summary: "3 rows added",
  update: { label: "Update", hint: "Save the changes into this record", onClick: noop },
  copy: { label: "Save as copy", hint: "Keep this record as it was and save a new one with the changes", onClick: noop },
  discard: { label: "Discard", onClick: noop },
  testId: "gallery-changes",
};

const demo = (props: Partial<ChangesStripProps>) => (
  <Box sx={{ maxWidth: 420 }}>
    <ChangesStrip {...EN} {...props} />
  </Box>
);

const gallery: GalleryModule = {
  section: "feedback",
  title: "ChangesStrip",
  demos: [
    { name: "Update, copy or discard", render: () => demo({}) },
    { name: "Rows reordered — a longer summary", render: () => demo({ summary: "Rows reordered and two deleted" }) },
    {
      name: "A protected record — its settings in Update's place",
      render: () =>
        demo({
          update: { label: "Open its settings", link: { href: "#settings" } },
          note: "This record is protected; switch the protection off in its settings to update it.",
        }),
    },
    { name: "A read-only record — no Update", render: () => demo({ update: undefined, note: "This record is read-only: save a copy to keep the changes." }) },
    { name: "Discard only", render: () => demo({ update: undefined, copy: undefined }) },
    { name: "Saving, then the save failed", render: () => demo({ update: { ...EN.update!, busy: true }, problem: "The save failed: the browser's storage is full." }) },
    {
      name: "Hebrew",
      render: () =>
        demo({
          title: "שינויים שלא נשמרו",
          summary: "נוספו 3 שורות",
          update: { label: "עדכון", hint: "שמירת השינויים ברשומה הזאת", onClick: noop },
          copy: { label: "שמירה כעותק", hint: "השארת הרשומה כפי שהייתה ושמירת רשומה חדשה עם השינויים", onClick: noop },
          discard: { label: "ביטול השינויים", onClick: noop },
        }),
    },
  ],
};

export default gallery;
