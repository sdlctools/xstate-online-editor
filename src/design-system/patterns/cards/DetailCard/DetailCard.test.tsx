import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EditIcon from "@mui/icons-material/Edit";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import StraightenIcon from "@mui/icons-material/Straighten";

import { IconAction } from "../../../components/toolbars";
import { expectNoAxeViolations } from "../../../../test/axe";
import DetailCard from "./DetailCard";

describe("DetailCard", () => {
  it("heads the card with the name, lists its facts as terms and values, and offers its actions", async () => {
    const onEdit = vi.fn();
    render(
      <DetailCard
        title="Quarterly report"
        group="Reports"
        groupIcon={<FolderOpenIcon data-testid="probe-group-icon" />}
        image="/favicon.svg"
        imageAlt="A chart"
        facts={[
          { id: "size", icon: <StraightenIcon />, label: "Size", value: "50 × 50 mm" },
          { id: "kind", label: "Kind", value: "Report" },
        ]}
        factsLabel="Facts"
        endAction={
          <IconAction label="Edit" onClick={onEdit} testId="probe-edit">
            <EditIcon />
          </IconAction>
        }
        testId="probe"
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Quarterly report" })).toBeInTheDocument();
    expect(screen.getByTestId("probe")).toHaveTextContent("Reports");
    expect(screen.getByTestId("probe-group-icon")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "A chart" })).toBeInTheDocument();
    const facts = screen.getByTestId("probe-facts");
    expect(facts.tagName).toBe("DL");
    expect(within(facts).getAllByRole("term").map((term) => term.textContent)).toEqual(["Size", "Kind"]);
    expect(screen.getByTestId("probe-facts-size")).toHaveTextContent("50 × 50 mm");
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations();
  });

  it("goes without a picture, an avatar or actions, and takes another heading level", () => {
    render(<DetailCard title="Notes" headingLevel={2} testId="probe" />);
    expect(screen.getByRole("heading", { level: 2, name: "Notes" })).toBeInTheDocument();
    expect(screen.queryByTestId("probe-picture")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("probe").querySelector(".MuiAvatar-root")).toBeNull();
  });

  it("lets a long title wrap rather than cutting it", () => {
    const long = "A very long name that a reader typed and that will not fit on one line of a narrow card";
    render(<DetailCard title={long} testId="probe" />);
    const heading = screen.getByRole("heading", { name: long });
    expect(heading).not.toHaveClass("MuiTypography-noWrap");
  });

  it("draws the host's own media in the picture's frame", () => {
    render(<DetailCard title="Notes" media={<span data-testid="probe-media" />} testId="probe" />);
    expect(within(screen.getByTestId("probe-picture")).getByTestId("probe-media")).toBeInTheDocument();
  });

  it("says a state, lists several values of one fact, and colours a value", () => {
    render(
      <DetailCard
        title="Shared folder"
        status={{ label: "Public", tone: "success" }}
        facts={[
          { id: "translations", label: "Translations", value: ["he", "en"] },
          { id: "state", label: "State", value: "Active", tone: "success" },
        ]}
        testId="probe"
      />,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("Public");
    expect(screen.getByTestId("probe-facts-translations").querySelectorAll(".MuiChip-root")).toHaveLength(2);
    expect(screen.getByTestId("probe-facts-translations")).toHaveTextContent("heen");
    expect(screen.getByTestId("probe-facts-state").querySelector(".MuiChip-root")).toHaveClass("MuiChip-colorSuccess");
  });

  it("carries a line under the name, tags and a description, and one thing across its foot", async () => {
    const onDetails = vi.fn();
    render(
      <DetailCard
        title="Meeting notes"
        caption="From the weekly template"
        tags={[{ id: "kind", label: "Notes" }]}
        description="What was agreed."
        footer={<button onClick={onDetails}>Details</button>}
        endAction={<button>never shown</button>}
        testId="probe"
      />,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("From the weekly template");
    expect(screen.getByTestId("probe-tag-kind")).toHaveTextContent("Notes");
    expect(screen.getByText("What was agreed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "never shown" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(onDetails).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("definition")).toBeNull();
  });

  it("requires a name, and the words for a picture", () => {
    // @ts-expect-error — a card is always named.
    render(<DetailCard testId="probe-unnamed" />);
    // @ts-expect-error — a picture comes with what it shows.
    render(<DetailCard title="Notes" image="/favicon.svg" testId="probe-no-alt" />);
    expect(screen.getByTestId("probe-no-alt")).toBeInTheDocument();
  });
});
