import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Link as RouterLink } from "react-router";

import { expectNoAxeViolations } from "../../../../test/axe";
import StatTile, { type StatTileProps } from "./StatTile";

const DIRECTIONS = { rise: "Rising", fall: "Falling", flat: "Flat" };
const DAYS = [24, 31, 18, 40, 22, 9, 12, 35, 41, 28];

describe("StatTile", () => {
  it("shows the label, the figure and its detail, and is no control without an action", async () => {
    render(<StatTile label="Orders" value="9" detail={<span>9 delivered</span>} testId="probe" />);
    expect(screen.getByTestId("probe")).toHaveTextContent("Orders");
    expect(screen.getByTestId("probe-value")).toHaveTextContent("9");
    expect(screen.getByTestId("probe-value").querySelector("[dir='ltr']")).not.toBeNull();
    expect(screen.getByTestId("probe-detail")).toHaveTextContent("9 delivered");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("leaves the detail, the change and the trend out when not given", () => {
    render(<StatTile label="Returns" value="5" testId="probe" />);
    expect(screen.queryByTestId("probe-detail")).toBeNull();
    expect(screen.queryByTestId("probe-change")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("is one button named by its contents, from the keyboard too", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<StatTile label="Orders" value="9" onOpen={onOpen} testId="probe" />);
    const button = screen.getByRole("button", { name: /Orders.*9/ });
    expect(button.querySelector("p, div")).toBeNull();
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledTimes(2);
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("is a link when given one", () => {
    render(
      <MemoryRouter>
        <StatTile label="Plans" value="1" link={{ component: RouterLink, to: "/plans" }} testId="probe" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /Plans/ })).toHaveAttribute("href", "/plans");
    expect(screen.getByTestId("probe-open")).toBeInTheDocument();
  });

  it("shows a signed change, said with what it is against, coloured by whether a rise is good", async () => {
    const { rerender } = render(<StatTile label="Orders" value="3,596" change={{ percent: -14.6, label: "against the previous 30 days" }} testId="probe" />);
    const chip = screen.getByTestId("probe-change");
    expect(chip).toHaveTextContent("-15% against the previous 30 days");
    expect(chip).toHaveClass("MuiChip-colorError");
    await expectNoAxeViolations(screen.getByTestId("probe"));
    rerender(<StatTile label="Errors" value="12" change={{ percent: -14.6, label: "against last week", riseIsGood: false }} testId="probe" />);
    expect(screen.getByTestId("probe-change")).toHaveClass("MuiChip-colorSuccess");
    rerender(<StatTile label="Orders" value="12" change={{ percent: 0.2, label: "against last week" }} testId="probe" />);
    expect(screen.getByTestId("probe-change")).toHaveTextContent("0%");
    expect(screen.getByTestId("probe-change")).toHaveClass("MuiChip-colorDefault");
  });

  it("draws its trend as a sparkline saying the change's direction", async () => {
    render(
      <StatTile
        label="Orders"
        value="3,596"
        change={{ percent: 12, label: "against last month" }}
        trend={{ values: [...DAYS].reverse(), label: "Orders per day", directionLabels: DIRECTIONS }}
        onOpen={() => {}}
        testId="probe"
      />,
    );
    const spark = screen.getByRole("img", { name: "Orders per day" });
    expect(spark).toHaveAccessibleDescription("Rising");
    expect(spark).toBe(screen.getByTestId("probe-trend"));
    await expectNoAxeViolations(screen.getByTestId("probe"));
  });

  it("says a figure was never measured, and shows no change then", () => {
    render(<StatTile label="Visits" value={null} unmeasured="Not collected" change={{ percent: 5, label: "against last week" }} testId="probe" />);
    expect(screen.getByTestId("probe-value")).toHaveTextContent("Not collected");
    expect(screen.queryByTestId("probe-change")).toBeNull();
  });

  it("requires a label, and a change's and a trend's words", () => {
    // @ts-expect-error: a tile is named by its label
    render(<StatTile value="1" testId="a" />);
    // @ts-expect-error: a change says what it is against
    const bareChange: StatTileProps = { label: "A", value: "1", change: { percent: 1 }, testId: "b" };
    // @ts-expect-error: a trend's sparkline is named and says its direction
    const bareTrend: StatTileProps = { label: "A", value: "1", trend: { values: [1, 2] }, testId: "c" };
    expect([bareChange, bareTrend]).toHaveLength(2);
  });
});
