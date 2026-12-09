import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import Figure from "./Figure";

/** A stand-in picture: shapes in shades of one ink, as a data address (no file, no colour of its own). */
const picture = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      `<rect width="${width}" height="${height}" fill-opacity="0.08"/>` +
      `<circle cx="${width * 0.3}" cy="${height * 0.45}" r="${height * 0.22}" fill-opacity="0.25"/>` +
      `<path d="M0 ${height} L${width * 0.45} ${height * 0.5} L${width * 0.7} ${height * 0.75} L${width} ${height * 0.35} L${width} ${height} Z" fill-opacity="0.35"/>` +
      `</svg>`,
  )}`;

const LANDSCAPE = picture(800, 450);
const TALL = picture(400, 800);

const gallery: GalleryModule = {
  section: "content",
  title: "Figure",
  demos: [
    { name: "The whole column, a caption under it", render: () => <Figure src={LANDSCAPE} alt="A hill under a sun" caption="The view from the ridge, at noon." testId="gallery-figure" /> },
    {
      name: "60% wide at the start, rounded and bordered",
      render: () => <Figure src={LANDSCAPE} alt="A hill under a sun" width="60%" align="start" rounded border caption="At the start of its line" testId="gallery-figure-start" />,
    },
    { name: "At the end, with a shadow", render: () => <Figure src={LANDSCAPE} alt="A hill under a sun" width="40%" align="end" shadow testId="gallery-figure-end" /> },
    {
      name: "No taller than 240 px: kept whole, or cropped to fill",
      render: () => (
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
          <Figure src={TALL} alt="A tall picture, whole" maxHeight="240px" caption="contain" testId="gallery-figure-contain" />
          <Figure src={TALL} alt="A tall picture, cropped" maxHeight="240px" fit="cover" caption="cover" testId="gallery-figure-cover" />
        </Box>
      ),
    },
    { name: "A link to the full-size image", render: () => <Figure src={LANDSCAPE} alt="" fullSize={{ label: "The picture, full size" }} width="50%" caption="Decorative: its alt is empty, the link has a name" testId="gallery-figure-link" /> },
    { name: "A Hebrew caption", render: () => <Figure src={LANDSCAPE} alt="גבעה תחת שמש" width="70%" align="start" caption="הנוף מהרכס, בצהריים." testId="gallery-figure-he" /> },
  ],
};

export default gallery;
