import type { GalleryModule } from "../../../gallery/types";
import ShareBars from "./ShareBars";

const gallery: GalleryModule = {
  section: "charts",
  title: "ShareBars",
  demos: [
    {
      name: "Shares in series colours, a Hebrew name among them",
      render: () => (
        <ShareBars
          label="Orders by region"
          items={[
            { id: "north", label: "North", value: 314, percent: 31.5, slot: 0 },
            { id: "south", label: "South", value: 266, percent: 26.7, slot: 1 },
            { id: "east", label: "East and the islands", value: 264, percent: 26.5, slot: 2 },
            { id: "he", label: "מרכז הארץ", value: 152, percent: 15.3, slot: 3 },
          ]}
          testId="gallery-share-series"
        />
      ),
    },
    {
      name: "Plain",
      render: () => (
        <ShareBars
          label="Orders by state"
          items={[
            { id: "done", label: "Delivered", value: 700, percent: 70 },
            { id: "open", label: "Open", value: 300, percent: 30 },
          ]}
          testId="gallery-share-plain"
        />
      ),
    },
    { name: "Empty", render: () => <ShareBars label="Nothing" items={[]} testId="gallery-share-empty" /> },
  ],
};

export default gallery;
