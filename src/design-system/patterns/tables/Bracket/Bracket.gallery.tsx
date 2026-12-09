import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import type { PatternSectionId } from "../../sections";
import Bracket, { type BracketMatch, type BracketProps, type BracketRound } from "./Bracket";

type Extra = { detail?: [string?, string?]; prefix?: [string?, string?]; winner?: 0 | 1 };

/** A match between two names: the scores as written, the winner the higher (or `extra.winner`, after a shoot-out), its words built from them. */
const match = (id: string, a: string, b: string, scoreA: string, scoreB: string, extra: Extra = {}): BracketMatch => {
  const value = (score: string) => Number.parseFloat(score.replace("½", ".5"));
  const winner = extra.winner ?? (value(scoreA) > value(scoreB) ? 0 : value(scoreB) > value(scoreA) ? 1 : undefined);
  return {
    id,
    sides: [
      { id: "a", name: a, score: scoreA, detail: extra.detail?.[0], prefix: extra.prefix?.[0], winner: winner === 0 },
      { id: "b", name: b, score: scoreB, detail: extra.detail?.[1], prefix: extra.prefix?.[1], winner: winner === 1 },
    ],
    label: `${a} ${scoreA}, ${b} ${scoreB}${winner === undefined ? "" : `: ${winner === 0 ? a : b} go through`}`,
  };
};

const EIGHT: BracketRound[] = [
  {
    id: "1",
    title: "Quarter-finals",
    matches: [
      match("1", "Northside Rovers", "Harbour United", "2", "0", { prefix: ["FC"] }),
      match("2", "Valley Athletic", "Riverside Town", "1", "3", { prefix: [undefined, "AFC"] }),
      match("3", "Hilltop Wanderers", "Eastgate Albion", "3", "1"),
      match("4", "Meadow Park Rangers", "Old Mill City", "1", "1", { detail: ["(3 p)", "(4 p)"], winner: 1 }),
    ],
  },
  {
    id: "2",
    title: "Semi-finals",
    matches: [match("5", "Northside Rovers", "Riverside Town", "2", "1"), match("6", "Hilltop Wanderers", "Old Mill City", "0", "2")],
  },
  { id: "3", title: "Final", matches: [match("7", "Northside Rovers", "Old Mill City", "3", "2")] },
];

const demo = (props: Partial<BracketProps> = {}) => (
  <Box sx={{ width: 0, minWidth: "100%" }}>
    <Bracket rounds={EIGHT} ariaLabel="County cup — bracket" emptyLabel="No matches yet." testId="gallery-bracket" {...props} />
  </Box>
);

const gallery: GalleryModule<PatternSectionId> = {
  section: "tables",
  title: "Bracket",
  demos: [
    {
      name: "A knockout of eight — three rounds, each match's winner bold and marked, read in words; a shoot-out muted after the score",
      render: () => demo(),
    },
    {
      name: "Two-legged ties — the aggregate as the score, the legs muted after it",
      render: () =>
        demo({
          rounds: [
            {
              id: "1",
              title: "Semi-finals",
              matches: [
                match("1", "Northside Rovers", "Harbour United", "3", "2", { detail: ["(2–1, 1–1)", "(1–2, 1–1)"] }),
                match("2", "Valley Athletic", "Riverside Town", "1", "4", { detail: ["(1–2, 0–2)", "(2–1, 2–0)"] }),
              ],
            },
            { id: "2", title: "Final", matches: [match("3", "Northside Rovers", "Riverside Town", "2", "2", { detail: ["(1–1, 1–1)", "(1–1, 1–1)"] })] },
          ],
        }),
    },
    {
      name: "A final round with a match for third place, captioned",
      render: () =>
        demo({
          rounds: [
            ...EIGHT.slice(0, 2),
            {
              id: "3",
              title: "Final",
              matches: [
                match("7", "Northside Rovers", "Old Mill City", "3", "2"),
                { ...match("8", "Riverside Town", "Hilltop Wanderers", "1", "2"), caption: "Match for third place" },
              ],
            },
          ],
        }),
    },
    {
      name: "Unfinished — the final level, no winner yet",
      render: () => demo({ rounds: [...EIGHT.slice(0, 2), { id: "3", title: "Final", matches: [match("7", "Northside Rovers", "Old Mill City", "1", "1")] }] }),
    },
    { name: "Still being read", render: () => demo({ loading: true, loadingLabel: "Reading the bracket…" }) },
    { name: "No round at all", render: () => demo({ rounds: [] }) },
    {
      name: "Long names — cut short in view, read whole",
      render: () =>
        demo({
          rounds: [
            {
              id: "1",
              title: "Final",
              matches: [
                match("1", "Northside Rovers Football and Athletic Club", "Harbour United Association Football Club of the Old Docks", "2", "1"),
              ],
            },
          ],
        }),
    },
    {
      name: "Hebrew names (switch the direction to RTL — the rounds run right to left)",
      render: () =>
        demo({
          ariaLabel: "גביע המחוז — טבלת נוקאאוט",
          rounds: [
            { id: "1", title: "חצי גמר", matches: [match("1", "הפועל הצפון", "מכבי החוף", "2", "0"), match("2", "עירוני השרון", "בני העמק", "1", "3")] },
            { id: "2", title: "גמר", matches: [match("3", "הפועל הצפון", "בני העמק", "2", "1")] },
          ],
        }),
    },
    { name: "Dense", render: () => demo({ density: "dense" }) },
    {
      name: "Half points as the score — the caller writes it as its competition does",
      render: () =>
        demo({
          ariaLabel: "Knockout — bracket",
          rounds: [
            { id: "1", title: "Semi-finals", matches: [match("1", "Ada Lovelace", "Alan Turing", "1½", "½"), match("2", "Grace Hopper", "Donald Knuth", "1", "2")] },
            { id: "2", title: "Final", matches: [match("3", "Ada Lovelace", "Donald Knuth", "2½", "1½")] },
          ],
        }),
    },
    {
      name: "Linked — each name to its club, each leg under its match",
      render: () =>
        demo({
          legsLabel: "Legs",
          rounds: EIGHT.map((round) => ({
            ...round,
            matches: round.matches.map((one) => ({
              ...one,
              sides: [
                { ...one.sides[0], link: { href: `#team-${one.id}-a` } },
                { ...one.sides[1], link: { href: `#team-${one.id}-b` } },
              ] as const,
              legs: ["1–0", "1–2"].map((label, index) => ({
                id: String(index + 1),
                label,
                name: `Leg ${index + 1}: ${one.sides[0].name} ${label.split("–")[0]}, ${one.sides[1].name} ${label.split("–")[1]}`,
                link: { href: `#match-${one.id}-${index + 1}` },
              })),
            })),
          })),
        }),
    },
  ],
};

export default gallery;
