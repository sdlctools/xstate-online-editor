import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { expectNoAxeViolations } from "../../../../test/axe";
import { acceptsFile } from "./acceptsFile";
import ImageSlot, { type ImageSlotProps } from "./ImageSlot";

const photo = (name = "front.png", type = "image/png") => new File(["png"], name, { type });

const WORDS = { title: "Front view", previewAlt: "Preview of the front view", chooseLabel: "Choose", replaceLabel: "Replace" } as const;

let made = 0;
const createObjectURL = vi.fn(() => `blob:probe/${++made}`);
const revokeObjectURL = vi.fn();

beforeEach(() => {
  made = 0;
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  // jsdom has no object URLs.
  Object.assign(URL, { createObjectURL, revokeObjectURL });
});

afterEach(() => {
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
});

const drop = (target: HTMLElement, files: File[]) => {
  const event = createEvent.drop(target);
  Object.defineProperty(event, "dataTransfer", { value: { files } });
  fireEvent(target, event);
};

describe("acceptsFile", () => {
  it("matches an extension, a MIME type and a family", () => {
    expect(acceptsFile(photo("a.PNG"), ".png")).toBe(true);
    expect(acceptsFile(photo("a.png"), [".jpg", ".jpeg"])).toBe(false);
    expect(acceptsFile(photo(), "image/*")).toBe(true);
    expect(acceptsFile(photo("a.txt", "text/plain"), "image/*")).toBe(false);
    expect(acceptsFile(photo(), "image/png, image/jpeg")).toBe(true);
    expect(acceptsFile(photo(), "")).toBe(true);
  });
});

describe("ImageSlot", () => {
  it("is a group named by its heading, empty at first, with a button that chooses a picture", async () => {
    const onFile = vi.fn();
    render(<ImageSlot {...WORDS} caption="Required" help="Face the camera." file={undefined} accept="image/*" onFile={onFile} testId="probe" />);
    const group = screen.getByRole("group", { name: "Front view" });
    expect(group).toBe(screen.getByTestId("probe"));
    expect(screen.getByRole("heading", { level: 2, name: "Front view" })).toBeInTheDocument();
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByText("Face the camera.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("probe-choose")).toHaveTextContent("Choose");
    const input = screen.getByTestId("probe-choose-input") as HTMLInputElement;
    expect(input.accept).toBe("image/*");
    const file = photo();
    await userEvent.upload(input, file);
    expect(onFile).toHaveBeenCalledWith(file);
    await expectNoAxeViolations();
  });

  it("shows the picture from an object URL, its name, replace and remove — named with the slot", async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const file = photo("קדמי.png");
    render(<ImageSlot {...WORDS} file={file} accept="image/*" onFile={() => {}} onRemove={onRemove} removeLabel="Remove" testId="probe" />);
    expect(screen.getByRole("img", { name: "Preview of the front view" })).toHaveAttribute("src", "blob:probe/1");
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(screen.getByTestId("probe-name")).toHaveTextContent("קדמי.png");
    expect(screen.getByTestId("probe-name")).toHaveAttribute("dir", "auto");
    expect(screen.getByTestId("probe-choose")).toHaveTextContent("Replace");
    await user.click(screen.getByRole("button", { name: "Remove Front view" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations();
  });

  it("revokes the object URL when the picture changes, goes, or the slot unmounts", () => {
    const props = { ...WORDS, accept: "image/*", onFile: () => {}, testId: "probe" };
    const { rerender, unmount } = render(<ImageSlot {...props} file={photo()} />);
    rerender(<ImageSlot {...props} file={photo("side.png")} />);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:probe/1");
    expect(screen.getByRole("img")).toHaveAttribute("src", "blob:probe/2");
    rerender(<ImageSlot {...props} file={undefined} />);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:probe/2");
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<ImageSlot {...props} file={photo("back.png")} />);
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:probe/3");
  });

  it("has no remove button without onRemove, and keeps the choose words without replaceLabel", () => {
    render(<ImageSlot title="Side" previewAlt="Side" chooseLabel="Choose" file={photo()} accept="image/*" onFile={() => {}} testId="probe" />);
    expect(screen.queryByTestId("probe-remove")).toBeNull();
    expect(screen.getByTestId("probe-choose")).toHaveTextContent("Choose");
  });

  it("takes a dropped picture of an accepted type, and nothing while disabled", () => {
    const onFile = vi.fn();
    const props = { ...WORDS, file: undefined, accept: ".png", onFile, testId: "probe" };
    const { rerender } = render(<ImageSlot {...props} />);
    const tile = screen.getByTestId("probe");
    fireEvent.dragOver(tile);
    expect(tile).toHaveAttribute("data-dragging", "true");
    drop(tile, [photo("notes.txt", "text/plain")]);
    expect(onFile).not.toHaveBeenCalled();
    expect(tile).not.toHaveAttribute("data-dragging");
    const file = photo();
    drop(tile, [file]);
    expect(onFile).toHaveBeenCalledWith(file);
    rerender(<ImageSlot {...props} disabled />);
    drop(tile, [photo()]);
    expect(onFile).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("probe-choose-input")).toBeDisabled();
  });

  it("takes its heading's level and extra actions", () => {
    render(<ImageSlot {...WORDS} headingComponent="h3" file={undefined} accept="image/*" onFile={() => {}} actions={<button type="button">Camera</button>} testId="probe" />);
    expect(screen.getByRole("heading", { level: 3, name: "Front view" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Camera" })).toBeInTheDocument();
  });

  it("requires its words, and remove's words with onRemove", () => {
    const base = { previewAlt: "x", chooseLabel: "Choose", file: undefined, accept: "image/*", onFile: () => {}, testId: "probe" };
    // @ts-expect-error — a tile with no title has no name
    const untitled: ImageSlotProps = { ...base };
    // @ts-expect-error — a remove button with no words has no name
    const unnamedRemove: ImageSlotProps = { ...base, title: "Front", onRemove: () => {} };
    expect([untitled.testId, unnamedRemove.testId]).toEqual(["probe", "probe"]);
  });
});
