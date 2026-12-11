import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import i18n from "../../../i18n";
import AppThemeWithLang from "../../../theme/AppThemeWithLang";
import { layoutChart } from "./chartLayout";
import { compileMachine } from "./compile";
import StatechartDiagram from "./StatechartDiagram";

vi.mock("./chartLayout", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./chartLayout")>()),
  layoutChart: vi.fn(),
}));

const chart = () => {
  const result = compileMachine('import { createMachine } from "xstate";\nexport const machine = createMachine({ id: "light", initial: "green", states: { green: { on: { TIMER: "yellow" } }, yellow: {} } });');
  if (!result.ok) throw new Error(result.error.message);
  return result.value.chart;
};

const renderDiagram = () =>
  render(
    <AppThemeWithLang>
      <StatechartDiagram chart={chart()} active={new Set()} canSend={() => false} onSend={() => {}} fit={false} />
    </AppThemeWithLang>,
  );

describe("the statechart diagram", () => {
  afterEach(async () => {
    vi.mocked(layoutChart).mockReset();
    await i18n.changeLanguage("en");
  });

  it("says why when the layout is rejected, instead of laying out forever", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(layoutChart).mockRejectedValue(new TypeError("Cannot read properties of undefined (reading 'a')"));
    renderDiagram();
    expect(await screen.findByRole("alert")).toHaveTextContent("The chart could not be laid out: Cannot read properties of undefined (reading 'a')");
    expect(screen.queryByTestId("playground-chart-pending")).not.toBeInTheDocument();
    expect(screen.queryByTestId("playground-chart")).not.toBeInTheDocument();
    expect(error).toHaveBeenCalledWith("elk", expect.any(TypeError));
    error.mockRestore();
  });

  it("says it in Hebrew too", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await i18n.changeLanguage("he");
    vi.mocked(layoutChart).mockRejectedValue(new Error("boom"));
    renderDiagram();
    expect(await screen.findByRole("alert")).toHaveTextContent("לא ניתן לפרוש את התרשים: boom");
    error.mockRestore();
  });
});
