import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";

import { expectNoAxeViolations } from "../../../../test/axe";
import SectionedDialog, { type SectionedDialogProps } from "./SectionedDialog";

const SECTIONS = [
  { id: "notice", icon: <PrivacyTipIcon />, title: "Local storage", body: <p>Local storage, not cookies.</p> },
  { id: "purpose", icon: <PrivacyTipIcon />, title: "Purpose", body: <p>Your preferences.</p> },
];

describe("SectionedDialog", () => {
  it("is a dialog named by its title, a heading per section, its icons hidden", async () => {
    render(<SectionedDialog open onClose={() => {}} title="Storage notice" sections={SECTIONS} closeLabel="Close" testId="probe" />);
    const dialog = screen.getByRole("dialog", { name: "Storage notice" });
    expect(within(dialog).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Local storage", "Purpose"]);
    expect(within(screen.getByTestId("probe-section-purpose")).getByText("Your preferences.")).toBeInTheDocument();
    expect(screen.getByTestId("probe-section-notice").querySelector("svg")?.closest('[aria-hidden="true"]')).not.toBeNull();
    await expectNoAxeViolations(dialog);
  });

  it("closes with its button and with Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<SectionedDialog open onClose={onClose} title="Storage notice" sections={SECTIONS} closeLabel="Close" testId="probe" />);
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("reads in Hebrew", () => {
    render(
      <SectionedDialog
        open
        onClose={() => {}}
        title="הודעת אחסון"
        sections={[{ id: "what", icon: <PrivacyTipIcon />, title: "מה נשמר", body: <p>ההעדפות שלך בלבד.</p> }]}
        closeLabel="סגירה"
        testId="probe"
      />,
    );
    expect(screen.getByRole("dialog", { name: "הודעת אחסון" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "מה נשמר" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "סגירה" })).toBe(screen.getByTestId("probe-close"));
  });

  it("renders nothing while closed", () => {
    render(<SectionedDialog open={false} onClose={() => {}} title="Storage notice" sections={SECTIONS} closeLabel="Close" testId="probe" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("requires its title and its button's words", () => {
    // @ts-expect-error — a dialog with no title is unnamed
    const untitled: SectionedDialogProps = { open: true, onClose: () => {}, sections: SECTIONS, closeLabel: "Close", testId: "probe" };
    // @ts-expect-error — a button with no words has no name
    const unlabelled: SectionedDialogProps = { open: true, onClose: () => {}, title: "Notice", sections: SECTIONS, testId: "probe" };
    expect([untitled.testId, unlabelled.testId]).toEqual(["probe", "probe"]);
  });
});
