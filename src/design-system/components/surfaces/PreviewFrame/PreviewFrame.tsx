import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";

/** What the preview is laid on: the paper's own colour, the sunken ground, or a white sheet (a page as it prints, in either scheme). */
export type PreviewGround = "paper" | "sunken" | "sheet";

export type PreviewFrameProps = {
  /** The surface: a preview, a canvas, an editor, a 3D view — or what stands in for it (a loading line, an empty state). */
  children: ReactNode;
  /** The surface's ground. Default `paper`. */
  ground?: PreviewGround;
  /** 16 px between the frame and the surface. Absent, the surface meets the frame (a canvas, a 3D view). */
  inset?: boolean;
  /**
   * The surface in the middle of its ground, its children laid one over
   * another (a 3D view under its loading line). Absent, the surface fills the
   * frame, a column it grows into.
   */
  centered?: boolean;
  /** The frame's least height, in px (where the columns stack and nothing else gives it one). */
  minHeight?: number;
  /** At the bar's start: a line about what is shown ("285.4 × 123.7 mm", "Drag to turn"), in the muted body2. */
  status?: ReactNode;
  /** After the status: small tools of the surface's own (Previous · Next, Reset the view). */
  tools?: ReactNode;
  /** At the bar's end: the surface's actions (Save SVG · Save PNG). */
  actions?: ReactNode;
  /**
   * `line` (the default): one line, centred, the actions pushed to the end.
   * `controls`: a bar of controls in boxes of their own (a zoom, a position),
   * stretched to one height, 16 px apart, and a size container
   * (`container-type: inline-size`), so its parts can lie by the bar's own
   * width. The host lays them out in `tools`.
   */
  bar?: "line" | "controls";
  /** The frame's test id; the surface is `<testId>-body`, the bar `<testId>-bar`. */
  testId: string;
};

const GROUND: Record<PreviewGround, string | undefined> = { paper: undefined, sunken: "background.sunken", sheet: "common.white" };

/**
 * **A preview, framed**: an outlined frame as tall as its column, holding
 * the surface a screen is about — a preview, a canvas, an editor — on its
 * ground, and under it a bar: what is shown, the surface's own tools, its
 * actions at the end. The bar is there only when it holds something. The
 * frame itself is not interactive; what is in it brings its own names.
 */
function PreviewFrame({
  children,
  ground = "paper",
  inset = false,
  centered = false,
  minHeight,
  status,
  tools,
  actions,
  bar = "line",
  testId,
}: PreviewFrameProps) {
  const hasBar = status !== undefined || tools !== undefined || actions !== undefined;
  const controls = bar === "controls";
  return (
    <Paper
      variant="outlined"
      data-testid={testId}
      sx={{ flexGrow: 1, minWidth: 0, minHeight, display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <Box
        data-testid={`${testId}-body`}
        sx={{
          flexGrow: 1,
          minHeight: 0,
          p: inset ? 2 : 0,
          bgcolor: GROUND[ground],
          ...(centered ? { display: "grid", placeItems: "center", "& > *": { gridArea: "1 / 1" } } : { display: "flex", flexDirection: "column" }),
        }}
      >
        {children}
      </Box>
      {hasBar && (
        <Box
          data-testid={`${testId}-bar`}
          sx={{
            p: 1.5,
            display: "flex",
            flexWrap: "wrap",
            borderTop: "1px solid",
            borderColor: "divider",
            ...(controls ? { gap: 2, alignItems: "stretch", containerType: "inline-size" } : { gap: 1.5, alignItems: "center" }),
          }}
        >
          {status !== undefined && (
            <Box component="span" sx={{ color: "text.secondary", typography: "body2" }}>
              {status}
            </Box>
          )}
          {tools}
          {actions !== undefined && (
            <Box sx={{ marginInlineStart: "auto", display: "flex", gap: 1, flexWrap: "wrap" }}>{actions}</Box>
          )}
        </Box>
      )}
    </Paper>
  );
}

export default PreviewFrame;
