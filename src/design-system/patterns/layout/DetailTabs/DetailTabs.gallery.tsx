import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import { StateBadge } from "../../../components/feedback";
import { KeyValueList } from "../../../components/lists";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import DetailTabs from "./DetailTabs";

const body = (words: string) => <Typography variant="body2">{words}</Typography>;

const TABS = [
  { id: "overview", label: "Overview", content: body("What the record is, as its owner wrote it.") },
  { id: "files", label: "Files", content: body("The files attached to it.") },
  { id: "history", label: "History", content: body("Every change, newest first.") },
  { id: "notes", label: "הערות", content: body("הערות של הקוראים.") },
];

const aside = (
  <Stack sx={{ gap: 1, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 1 }}>
    <StateBadge state="done" label="Done" testId="gallery-detail-tabs-state" />
    <KeyValueList
      rows={[
        { id: "owner", label: "Owner", value: "דנה לוי", dir: "auto" },
        { id: "created", label: "Created", value: "19 Nov 2026", dir: "ltr" },
      ]}
      testId="gallery-detail-tabs-facts"
    />
  </Stack>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "layout",
  title: "DetailTabs",
  demos: [
    {
      name: "Sections as tabs, the shared summary at the top of the end column (above the tabs when narrow)",
      render: () => <DetailTabs tabs={TABS} aside={aside} asideLabel="Summary" tabsLabel="Sections" testId="gallery-detail-tabs" />,
    },
    {
      name: "Without an aside: the tabs take the whole width",
      render: () => <DetailTabs tabs={TABS.slice(0, 2)} asideLabel="Summary" tabsLabel="Sections" testId="gallery-detail-tabs-plain" />,
    },
  ],
};

export default gallery;
