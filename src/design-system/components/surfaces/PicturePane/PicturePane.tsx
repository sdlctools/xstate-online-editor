import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";

export type PicturePaneProps = {
  /** The picture's address; absent, the pane shows only its ground (a new record, before it has an image). */
  image?: string;
  /** What the picture shows, or `""` when the heading over the pane says it. */
  imageAlt: string;
  /** The pane's frame, as CSS `aspect-ratio` (default `"1 / 1"`). */
  ratio?: string;
  /**
   * A checkerboard under the picture, so its transparent parts show as
   * transparent (the default: a cut-out, a mock-up). `false`: the paper (a
   * photo).
   */
  checkerboard?: boolean;
  /** Under the picture, in the card: a way to change it (a "New image" button while editing). */
  footer?: ReactNode;
  /** The card's test id; the picture's ground is `<testId>-ground`. */
  testId: string;
};

/**
 * **A picture shown whole, on a checkerboard** — a side column's preview of
 * a record's image: a card at an aspect ratio (square by default), the
 * picture contained and centred over a transparency checkerboard drawn in the
 * theme's own colours; plain, a photo on the paper, with a way to change it
 * under it. Not interactive itself.
 */
function PicturePane({ image, imageAlt, ratio = "1 / 1", checkerboard = true, footer, testId }: PicturePaneProps) {
  return (
    <Card variant="outlined" data-testid={testId}>
      <Box
        data-testid={`${testId}-ground`}
        sx={(theme) => {
          const palette = theme.vars?.palette ?? theme.palette;
          return {
            aspectRatio: ratio,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            m: 1,
            backgroundColor: palette.background.paper,
            // A checkerboard in the theme's own colours, as ColorField's swatch draws it.
            ...(checkerboard
              ? {
                  backgroundImage: `conic-gradient(${palette.divider} 90deg, transparent 90deg 180deg, ${palette.divider} 180deg 270deg, transparent 270deg)`,
                  backgroundSize: "20px 20px",
                }
              : {}),
          };
        }}
      >
        {image === undefined ? null : (
          <Box component="img" src={image} alt={imageAlt} sx={{ display: "block", maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        )}
      </Box>
      {footer === undefined ? null : <Box sx={{ px: 1, pb: 1 }}>{footer}</Box>}
    </Card>
  );
}

export default PicturePane;
