import Box from "@mui/material/Box";
import TableCell from "@mui/material/TableCell";

import { demoTable, textCell } from "../../../gallery/demoTable";
import type { GalleryModule } from "../../../gallery/types";
import ResultMark from "./ResultMark";

const gallery: GalleryModule = {
  section: "tables",
  title: "ResultMark",
  demos: [
    {
      name: "The five outcomes — a win, a draw, a loss, an unfinished match, no match (each read by its words, not its glyph)",
      render: () =>
        demoTable(
          <>
            {textCell("Team")}
            {textCell("1")}
            {textCell("2")}
            {textCell("3")}
            {textCell("4")}
            {textCell("5")}
          </>,
          [
            <>
              {textCell("Northside Rovers")}
              <TableCell>
                <ResultMark outcome="win" label="Round 1, against Harbour United: win" />
              </TableCell>
              <TableCell>
                <ResultMark outcome="draw" label="Round 2, against Valley Athletic: draw" />
              </TableCell>
              <TableCell>
                <ResultMark outcome="loss" label="Round 3, against Riverside Town: loss" />
              </TableCell>
              <TableCell>
                <ResultMark outcome="unfinished" label="Round 4, against Hilltop Wanderers: unfinished" />
              </TableCell>
              <TableCell>
                <ResultMark outcome="none" label="Round 5: no match" />
              </TableCell>
            </>,
          ],
        ),
    },
    {
      name: "Several in one cell, a space between — every result between the same two",
      render: () =>
        demoTable(<>{textCell("Team")}{textCell("Harbour United")}</>, [
          <>
            {textCell("Northside Rovers")}
            <TableCell>
              <ResultMark outcome="draw" label="Round 2, against Harbour United: draw" />{" "}
              <ResultMark outcome="win" label="Round 9, against Harbour United: win" />
            </TableCell>
          </>,
        ]),
    },
    {
      name: "A legend's entries — the glyph, then its words in view",
      render: () => (
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 3, typography: "caption" }}>
          <ResultMark legend outcome="unfinished" label="unfinished match" />
          <ResultMark legend outcome="none" label="no match" />
        </Box>
      ),
    },
    {
      name: "A caller's own glyphs — the scores, toned by the outcome",
      render: () =>
        demoTable(<>{textCell("Team")}{textCell("1")}{textCell("2")}{textCell("3")}</>, [
          <>
            {textCell("Northside Rovers")}
            <TableCell>
              <ResultMark outcome="win" glyph="3–1" label="Round 1, against Harbour United: 3–1, won" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="draw" glyph="2–2" label="Round 2, against Valley Athletic: 2–2, drawn" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="loss" glyph="0–1" label="Round 3, against Riverside Town: 0–1, lost" />
            </TableCell>
          </>,
        ]),
    },
    {
      name: "A competition's own notation — 1, ½ and 0 as each mark's glyph",
      render: () =>
        demoTable(<>{textCell("Player")}{textCell("1")}{textCell("2")}{textCell("3")}</>, [
          <>
            {textCell("Ada Lovelace")}
            <TableCell>
              <ResultMark outcome="win" glyph="1" label="Round 1, against Alan Turing: win" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="draw" glyph="½" label="Round 2, against Grace Hopper: draw" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="loss" glyph="0" label="Round 3, against Donald Knuth: loss" />
            </TableCell>
          </>,
        ]),
    },
    {
      name: "Hebrew letters as the glyphs — נ, ת, ה (switch the direction to RTL)",
      render: () =>
        demoTable(<>{textCell("קבוצה")}{textCell("1")}{textCell("2")}{textCell("3")}</>, [
          <>
            {textCell("הפועל הצפון")}
            <TableCell>
              <ResultMark outcome="win" glyph="נ" label="מחזור 1, נגד מכבי החוף: ניצחון" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="draw" glyph="ת" label="מחזור 2, נגד עירוני השרון: תיקו" />
            </TableCell>
            <TableCell>
              <ResultMark outcome="loss" glyph="ה" label="מחזור 3, נגד בני העמק: הפסד" />
            </TableCell>
          </>,
        ]),
    },
    {
      name: "A Hebrew legend (switch the direction to RTL)",
      render: () => (
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 3, typography: "caption" }}>
          <ResultMark legend outcome="unfinished" label="משחק שלא הסתיים" />
          <ResultMark legend outcome="none" label="אין משחק" />
        </Box>
      ),
    },
  ],
};

export default gallery;
