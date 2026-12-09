import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import Bracket, { type BracketMatch, type BracketRound } from "./Bracket";

const match = (id: string, a: string, b: string, scores: [string, string], winner?: 0 | 1, detail?: [string, string]): BracketMatch => ({
  id,
  sides: [
    { id: "a", name: a, score: scores[0], winner: winner === 0, detail: detail?.[0] },
    { id: "b", name: b, score: scores[1], winner: winner === 1, detail: detail?.[1] },
  ],
  label: `${a} ${scores[0]}, ${b} ${scores[1]}${winner === undefined ? "" : `: ${winner === 0 ? a : b} go through`}`,
});

const ROUNDS: BracketRound[] = [
  {
    id: "1",
    title: "Semi-finals",
    matches: [match("1", "Ada", "Alan", ["2", "0"], 0), match("2", "Grace", "Donald", ["1", "1"], 1, ["(3 p)", "(4 p)"])],
  },
  { id: "2", title: "Final", matches: [match("3", "Ada", "Donald", ["1", "1"])] },
];

const mount = (props: Partial<Parameters<typeof Bracket>[0]> = {}) =>
  render(<Bracket rounds={ROUNDS} ariaLabel="Cup — bracket" emptyLabel="No matches." testId="b" {...props} />);

describe("Bracket", () => {
  it("is a named region the keyboard can reach and scroll", async () => {
    const user = userEvent.setup();
    mount();
    const region = screen.getByRole("region", { name: "Cup — bracket" });
    await user.tab();
    expect(region).toHaveFocus();
  });

  it("is a list per round, named by its title, a match per item read by its words", () => {
    mount();
    const semis = screen.getByRole("list", { name: "Semi-finals" });
    expect(within(semis).getAllByRole("listitem")).toHaveLength(2);
    expect(within(semis).getByText("Grace 1, Donald 1: Donald go through")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Final" })).toBeInTheDocument();
  });

  it("marks the side that went through — bold, and in the words — and only it", () => {
    mount();
    expect(screen.getByTestId("b-match-2-b")).toHaveAttribute("data-winner", "true");
    expect(screen.getByTestId("b-match-2-b")).toHaveStyle({ fontWeight: 700 });
    expect(screen.getByTestId("b-match-2-a")).not.toHaveAttribute("data-winner");
    // A level match marks no one.
    expect(screen.getByTestId("b-match-3-a")).not.toHaveAttribute("data-winner");
    expect(screen.getByTestId("b-match-3-b")).not.toHaveAttribute("data-winner");
  });

  it("shows a side's score and its detail, pinned left to right, out of the screen reader's way", () => {
    mount();
    const line = screen.getByTestId("b-match-2-b");
    expect(line).toHaveTextContent("Donald1(4 p)");
    expect(line.closest("[aria-hidden]")).not.toBeNull();
    expect(within(line).getByText("1")).toHaveAttribute("dir", "ltr");
  });

  it("shows a match's caption over its box, out of the screen reader's way", () => {
    mount({ rounds: [{ id: "1", title: "Final", matches: [{ ...match("1", "Ada", "Alan", ["2", "0"], 0), caption: "Match for third place" }] }] });
    expect(screen.getByTestId("b-match-1-caption")).toHaveTextContent("Match for third place");
    expect(screen.getByTestId("b-match-1-caption").closest("[aria-hidden]")).not.toBeNull();
  });

  it("shows a side's chip before its name and its flag after it", () => {
    const [semis] = ROUNDS;
    const first = semis.matches[0];
    mount({
      rounds: [
        {
          ...semis,
          matches: [
            { ...first, sides: [{ ...first.sides[0], badge: { label: "C", tone: "warning", name: "Defending champions" }, flag: { code: "fr", label: "France" } }, first.sides[1]] },
          ],
        },
      ],
    });
    const line = screen.getByTestId("b-match-1-a");
    expect(within(line).getByText("C")).toBeInTheDocument();
    expect(line.querySelector("img[data-flag='fr']")).not.toBeNull();
  });

  it("says it is reading, busy, and that it has nothing — in place of the rounds", () => {
    const { unmount } = mount({ loading: true, loadingLabel: "Reading…" });
    expect(screen.getByRole("status")).toHaveTextContent("Reading…");
    expect(screen.getByRole("region")).toHaveAttribute("aria-busy", "true");
    unmount();
    mount({ rounds: [] });
    expect(screen.getByTestId("b-empty")).toHaveTextContent("No matches.");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("tightens its match boxes when dense", () => {
    const { unmount } = mount();
    const normal = screen.getByTestId("b-match-1-a").className;
    unmount();
    mount({ density: "dense" });
    expect(screen.getByTestId("b-match-1-a").className).not.toBe(normal);
  });

  it("cannot be nameless — the types refuse a bracket with no label", () => {
    // @ts-expect-error — the region is named by its ariaLabel.
    const nameless = <Bracket rounds={ROUNDS} emptyLabel="No matches." testId="b" />;
    expect(nameless).toBeTruthy();
  });

  it("passes axe", async () => {
    mount();
    await expectNoAxeViolations();
  });

  describe("links", () => {
    const linked: BracketRound[] = [
      {
        id: "1",
        title: "Final",
        matches: [
          {
            ...match("1", "Ada", "Alan", ["3", "1"], 0),
            sides: [
              { id: "a", name: "Ada", score: "3", winner: true, prefix: "FC", link: { href: "/teams/ada" } },
              { id: "b", name: "Alan", score: "1" },
            ],
            legs: [
              { id: "1", label: "2–0", name: "Leg 1: Ada 2, Alan 0", link: { href: "/matches/1" } },
              { id: "2", label: "1–1", name: "Leg 2: Ada 1, Alan 1", link: { href: "/matches/2" } },
            ],
          },
        ],
      },
    ];

    it("makes a side's name a link, read alone beside the match's words — the rest of its line hidden", () => {
      mount({ rounds: linked, legsLabel: "Legs" });
      const link = screen.getByRole("link", { name: "Ada" });
      expect(link).toHaveAttribute("href", "/teams/ada");
      expect(link.closest("[aria-hidden]")).toBeNull();
      expect(screen.getByText("FC").closest("[aria-hidden]")).not.toBeNull();
      expect(screen.getByText("3").closest("[aria-hidden]")).not.toBeNull();
      // A side with no link stays hidden whole.
      expect(screen.getByTestId("b-match-1-b")).toHaveAttribute("aria-hidden", "true");
    });

    it("lists a match's legs as links under it, each read by its own words", async () => {
      mount({ rounds: linked, legsLabel: "Legs" });
      const legs = screen.getByRole("list", { name: "Legs" });
      expect(within(legs).getByRole("link", { name: "Leg 2: Ada 1, Alan 1" })).toHaveAttribute("href", "/matches/2");
      expect(within(legs).getAllByRole("link")).toHaveLength(2);
      expect(screen.getByTestId("b-match-1-legs-2")).toHaveTextContent("1–1");
      await expectNoAxeViolations();
    });

    it("draws no legs row where a match has none", () => {
      mount();
      expect(screen.queryByTestId("b-match-1-legs")).not.toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });
});
