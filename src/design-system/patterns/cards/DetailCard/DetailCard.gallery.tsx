import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import EditIcon from "@mui/icons-material/Edit";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import LanguageIcon from "@mui/icons-material/Language";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlined";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import StraightenIcon from "@mui/icons-material/Straighten";
import TranslateIcon from "@mui/icons-material/Translate";

import { IconAction } from "../../../components/toolbars";
import { demoPreview } from "../../../gallery/demoPreview";
import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import DetailCard from "./DetailCard";

const FACTS = [
  { id: "size", icon: <StraightenIcon />, label: "Size", value: "50 × 50 mm", dir: "ltr" as const },
  { id: "kind", icon: <CategoryOutlinedIcon />, label: "Kind", value: "Report" },
  { id: "owner", icon: <PersonOutlineIcon />, label: "Owner", value: "דנה לוי", dir: "auto" as const },
  { id: "updated", icon: <AccessTimeIcon />, label: "Updated", value: "21/05/2026", dir: "ltr" as const },
];

const actions = (id: string) => ({
  startAction: (
    <IconAction label="Add to favourites" onClick={() => {}} testId={`${id}-star`}>
      <StarBorderIcon />
    </IconAction>
  ),
  endAction: (
    <IconAction label="Edit" onClick={() => {}} testId={`${id}-edit`}>
      <EditIcon />
    </IconAction>
  ),
});

const gallery: GalleryModule<PatternSectionId> = {
  section: "cards",
  title: "DetailCard",
  demos: [
    {
      name: "The whole card: avatar, group, picture, facts, two actions",
      render: () => (
        <Box sx={{ maxWidth: 280 }}>
          <DetailCard
            title="Quarterly report for the northern region, with every branch"
            group="Reports"
            groupIcon={<FolderOpenIcon />}
            avatarIcon={<FolderOpenIcon />}
            media={demoPreview}
            facts={FACTS}
            {...actions("gallery-detail-card")}
            testId="gallery-detail-card"
          />
        </Box>
      ),
    },
    {
      name: "A reader's words (Hebrew), no picture, no actions",
      render: () => (
        <Box sx={{ maxWidth: 280 }}>
          <DetailCard title="דוח רבעוני" group="דוחות" facts={FACTS.slice(0, 2)} testId="gallery-detail-card-he" />
        </Box>
      ),
    },
    {
      name: "A state chip, several values in one fact",
      render: () => (
        <Box sx={{ maxWidth: 280 }}>
          <DetailCard
            title="Shared folder"
            avatarIcon={<FolderOpenIcon />}
            status={{ label: "Public", tone: "success" }}
            media={demoPreview}
            facts={[
              { id: "created", icon: <AccessTimeIcon />, label: "Created", value: "03/01/2026", dir: "ltr" },
              { id: "language", icon: <LanguageIcon />, label: "Language", value: "en" },
              { id: "translations", icon: <TranslateIcon />, label: "Translations", value: ["he", "en"] },
            ]}
            {...actions("gallery-detail-card-status")}
            testId="gallery-detail-card-status"
          />
        </Box>
      ),
    },
    {
      name: "An address under the name, a wide picture, a toned fact, one button across the foot",
      render: () => (
        <Box sx={{ maxWidth: 280 }}>
          <DetailCard
            title="Public site"
            avatarIcon={<LanguageIcon />}
            caption={<Link href="https://example.com">https://example.com</Link>}
            image="/favicon.svg"
            imageAlt="The site's logo"
            imageRatio="2 / 1"
            facts={[
              { id: "state", icon: <CloudDoneIcon />, label: "State", value: "Active", tone: "success" },
              { id: "translations", icon: <TranslateIcon />, label: "Translations", value: ["he", "en", "ja"] },
            ]}
            footer={
              <Button variant="outlined" size="small" fullWidth>
                Details
              </Button>
            }
            testId="gallery-detail-card-site"
          />
        </Box>
      ),
    },
    {
      name: "Tags and a description instead of facts",
      render: () => (
        <Box sx={{ maxWidth: 240 }}>
          <DetailCard
            title="Meeting notes"
            caption="From the weekly template"
            tags={[
              { id: "kind", label: "Notes", icon: <CategoryOutlinedIcon /> },
              { id: "draft", label: "Draft", outlined: true },
            ]}
            description="סיכום הפגישה השבועית, עם המשימות לשבוע הבא."
            {...actions("gallery-detail-card-notes")}
            testId="gallery-detail-card-notes"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
