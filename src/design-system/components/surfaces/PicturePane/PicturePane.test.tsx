import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { expectNoAxeViolations } from "../../../../test/axe";
import PicturePane from "./PicturePane";

describe("PicturePane", () => {
  it("shows the picture whole, on a checkerboard", async () => {
    render(<PicturePane image="/demo/picture.png" imageAlt="A keychain" testId="probe" />);
    expect(screen.getByRole("img", { name: "A keychain" })).toHaveAttribute("src", "/demo/picture.png");
    expect(getComputedStyle(screen.getByTestId("probe-ground")).backgroundImage).toContain("conic-gradient");
    await expectNoAxeViolations();
  });

  it("is a bare ground before there is a picture, plain when asked, with something under it", () => {
    const { rerender } = render(<PicturePane imageAlt="" testId="probe" />);
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<PicturePane image="/demo/picture.png" imageAlt="" checkerboard={false} footer={<button>New image</button>} testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe-ground")).backgroundImage).not.toContain("conic-gradient");
    expect(screen.getByRole("button", { name: "New image" })).toBeInTheDocument();
  });

  it("takes its frame's aspect ratio", () => {
    render(<PicturePane image="/demo/picture.png" imageAlt="" ratio="4 / 3" testId="probe" />);
    expect(getComputedStyle(screen.getByTestId("probe-ground")).aspectRatio.replace(/\s/g, "")).toBe("4/3");
  });

  it("must say what the picture shows, or that the heading says it", () => {
    // @ts-expect-error — the picture's alternative text is required ("" when a heading says it).
    render(<PicturePane image="/demo/picture.png" testId="probe" />);
  });
});
