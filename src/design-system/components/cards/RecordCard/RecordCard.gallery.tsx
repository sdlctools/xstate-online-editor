import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";

import { demoPreview } from "../../../gallery/demoPreview";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import { IconAction } from "../../toolbars";
import CardGrid from "../CardGrid/CardGrid";
import RecordCard from "./RecordCard";

const narrow = (card: ReactNode) => <Box sx={{ width: 220 }}>{card}</Box>;

const gallery: GalleryModule = {
  section: "cards",
  title: "RecordCard",
  demos: [
    {
      name: "Preview, name, caption, an action and a pick",
      render: () =>
        narrow(
          <WithState initial={false}>
            {(picked, setPicked) => (
              <RecordCard
                preview={demoPreview}
                name="Website relaunch — the landing page"
                caption="WEB-97 · 24 pages"
                onOpen={() => {}}
                openLabel="Open Website relaunch"
                actions={
                  <IconAction label="Download" testId="gallery-record-card-download">
                    <DownloadRoundedIcon fontSize="small" />
                  </IconAction>
                }
                pick={{ checked: picked, onToggle: () => setPicked(!picked), label: "Pick Website relaunch" }}
                testId="gallery-record-card"
              />
            )}
          </WithState>,
        ),
    },
    {
      name: "A third line — the category a record belongs to",
      render: () =>
        narrow(
          <RecordCard
            preview={demoPreview}
            name="Landing page"
            caption="24 pages · 2026-09-03"
            detail="Marketing: website · WEB-90"
            onOpen={() => {}}
            openLabel="Open Website relaunch"
            testId="gallery-record-card-detail"
          />,
        ),
    },
    {
      name: "A record that will not read — no button, the reason in its square",
      render: () =>
        narrow(
          <RecordCard
            preview={<Box sx={{ height: "100%", display: "grid", placeItems: "center", bgcolor: "action.hover", typography: "caption", color: "text.secondary" }}>This record cannot be read.</Box>}
            name="Broken record"
            openLabel="Open"
            testId="gallery-record-card-unreadable"
          />,
        ),
    },
    {
      name: "Chosen from a grid — one selected: outlined, a check mark, pressed",
      render: () => (
        <WithState initial={"b"}>
          {(chosen, setChosen) => (
            <CardGrid size="compact" ariaLabel="Choose a starting point" testId="gallery-record-card-choose">
              {[
                { id: "a", name: "Landing page" },
                { id: "b", name: "דף נחיתה" },
                { id: "c", name: "Brand guidelines" },
              ].map((card) => (
                <RecordCard
                  key={card.id}
                  preview={demoPreview}
                  name={card.name}
                  caption="24 pages"
                  onOpen={() => setChosen(chosen === card.id ? "" : card.id)}
                  openLabel={`Use ${card.name}`}
                  selected={chosen === card.id}
                  testId={`gallery-record-card-choose-${card.id}`}
                />
              ))}
            </CardGrid>
          )}
        </WithState>
      ),
    },
    {
      name: "Name only, opened by a link",
      render: () => narrow(<RecordCard preview={demoPreview} name="Brand guidelines" link={{ href: "#card" }} openLabel="Open" testId="gallery-record-card-link" />),
    },
  ],
};

export default gallery;
