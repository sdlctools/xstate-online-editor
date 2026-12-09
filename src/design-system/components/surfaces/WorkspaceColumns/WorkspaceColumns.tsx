import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";

/**
 * How the workspace is laid out: `three` columns (start, main, end), or
 * `two` (the main column, and one column beside it holding the start's
 * parts above the end's).
 */
export type WorkspaceLayout = "three" | "two";

/** Names that make a column a `region` landmark — give one to a column a reader would jump to. */
export type WorkspaceColumnLabels = {
  start?: string;
  main?: string;
  end?: string;
  /** `two` only: the one side column, which is what scrolls there. */
  side?: string;
};

type WorkspaceColumnsBase = {
  /** The column before the main one: what the work is told (its settings). */
  start: ReactNode;
  /** The main column: the preview, the canvas, the editor. It takes the room the side columns leave. */
  main: ReactNode;
  /** `three`: each side column's width, in px. Default 320 each. Under `lg` the two stack in one column, the wider of them. */
  startWidth?: number;
  endWidth?: number;
  /** `two`: the side column's width, in px — a little wider than three's, as it holds both. Default 360. */
  sideWidth?: number;
  /**
   * The workspace's height from `md` up, as CSS (`"calc(100dvh - 232px)"`).
   * Absent, it fills its parent: a flex item from no height up (a flex
   * column), or `100%` of a parent with a height.
   */
  height?: string;
  /** Its least height from `md` up, in px. Default 420. */
  minHeight?: number;
  /**
   * Names for the columns: a named column is a `region` landmark, and a
   * named column that scrolls on its own is also a tab stop (with the focus
   * ring), so it can be scrolled from the keyboard. Unnamed, a column is a
   * plain box.
   */
  labels?: WorkspaceColumnLabels;
  /** The root's test id; the columns are `<testId>-start`, `-main`, `-end` (and `-side` in `two`). */
  testId: string;
};

export type WorkspaceColumnsProps = WorkspaceColumnsBase &
  (
    | {
        /** `three`, the default. */
        layout?: "three";
        /** The column after the main one: what comes of the work (a summary, saving, where it goes next). */
        end: ReactNode;
      }
    | {
        /** `two`: the start's and the end's parts in one column after the main one. */
        layout: "two";
        /** At the side column's foot: pushed down when there is room, held in view when the column scrolls. */
        end?: ReactNode;
      }
  );

/*
  A side column scrolls on its own. Its scrollbar's room is kept whether
  it shows or not (`scrollbarGutter`): what is in it may size itself by
  its width, so a scrollbar that took width when it came would shrink that
  content until it fitted, lose the scrollbar, grow again — and flicker.
*/
const scroller = { minWidth: 0, minHeight: 0, overflowY: { md: "auto" }, scrollbarGutter: { md: "stable" } } as const;

const stack = { display: "flex", flexDirection: "column", gap: 2 } as const;

/** A column's landmark props: a named `region`; a named scroller is focusable too. */
const named = (label: string | undefined, scrolls: boolean) =>
  label === undefined
    ? {}
    : { role: "region", "aria-label": label, ...(scrolls ? { tabIndex: 0 } : {}) };

const focusable = (theme: Theme) => ({ "&:focus-visible": { ...theme.mixins.focusRing } });

/**
 * **A workspace's columns**: its settings, its main surface, its results,
 * each scrolling on its own, the main one taking what the side columns
 * leave. A screen whose work is one surface with tools around it (an
 * editor, a preview with its options) lays itself out with it.
 *
 * `three`: under `lg` the two side columns stand one above the other beside
 * the main one; under `md` everything is one column, the main one first. In
 * the document the start always comes first, then the main, then the end —
 * the order a keyboard and a screen reader go by.
 *
 * `two`: the start's and the end's parts share one column after the main
 * one, the start first, the end at its foot (pushed to the bottom when there
 * is room, held in view when the column scrolls); under `md`, one column.
 *
 * Logical throughout: in a right-to-left language the columns mirror with
 * the page. Not interactive itself.
 */
function WorkspaceColumns({
  start,
  main,
  end,
  layout = "three",
  startWidth = 320,
  endWidth = 320,
  sideWidth = 360,
  height,
  minHeight = 420,
  labels = {},
  testId,
}: WorkspaceColumnsProps) {
  const fill = height === undefined ? { flex: { md: "1 1 0" }, height: { md: "100%" } } : { height: { md: height } };
  const mainColumn = (
    <Box data-testid={`${testId}-main`} {...named(labels.main, false)} sx={{ gridArea: "main", minWidth: 0, minHeight: 0, display: "flex" }}>
      {main}
    </Box>
  );

  if (layout === "two") {
    return (
      <Box
        data-testid={testId}
        data-layout="two"
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: `minmax(0, 1fr) ${sideWidth}px` },
          gridTemplateAreas: { xs: `"main" "side"`, md: `"main side"` },
          gridTemplateRows: { md: "minmax(0, 1fr)" },
          minHeight: { md: minHeight },
          ...fill,
        }}
      >
        <Box
          data-testid={`${testId}-side`}
          {...named(labels.side, true)}
          sx={(theme) => ({ gridArea: "side", ...scroller, ...stack, ...focusable(theme) })}
        >
          <Box data-testid={`${testId}-start`} {...named(labels.start, false)} sx={stack}>
            {start}
          </Box>
          {end !== undefined && (
            <Box
              data-testid={`${testId}-end`}
              {...named(labels.end, false)}
              sx={{ ...stack, mt: "auto", position: { md: "sticky" }, insetBlockEnd: { md: 0 }, zIndex: 1 }}
            >
              {end}
            </Box>
          )}
        </Box>
        {mainColumn}
      </Box>
    );
  }

  return (
    <Box
      data-testid={testId}
      data-layout="three"
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: `minmax(0, 1fr) ${Math.max(startWidth, endWidth)}px`,
          lg: `${startWidth}px minmax(0, 1fr) ${endWidth}px`,
        },
        gridTemplateAreas: { xs: `"main" "start" "end"`, md: `"main start" "main end"`, lg: `"start main end"` },
        gridTemplateRows: { md: "minmax(0, 1fr) minmax(0, 1fr)", lg: "minmax(0, 1fr)" },
        minHeight: { md: minHeight },
        ...fill,
      }}
    >
      <Box
        data-testid={`${testId}-start`}
        {...named(labels.start, true)}
        sx={(theme) => ({ gridArea: "start", ...scroller, ...stack, ...focusable(theme) })}
      >
        {start}
      </Box>
      {mainColumn}
      <Box
        data-testid={`${testId}-end`}
        {...named(labels.end, true)}
        sx={(theme) => ({ gridArea: "end", ...scroller, ...stack, ...focusable(theme) })}
      >
        {end}
      </Box>
    </Box>
  );
}

export default WorkspaceColumns;
