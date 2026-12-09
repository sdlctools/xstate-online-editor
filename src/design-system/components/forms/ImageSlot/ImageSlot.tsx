import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../a11y";
import FileInputButton from "../FileInputButton/FileInputButton";
import { acceptsFile } from "./acceptsFile";

/** Its remove button, and the words on it ("Remove") — required together. */
type Removal = { onRemove: () => void; removeLabel: VisibleLabel } | { onRemove?: undefined; removeLabel?: undefined };

export type ImageSlotProps = Removal & {
  /** What the picture is ("Front view") — the tile's heading and the name of its group. */
  title: VisibleLabel;
  /** The heading's level: `h2` under a screen's `h1` (the default), `h3` under a section's heading. */
  headingComponent?: "h2" | "h3" | "h4";
  /** A short line under the title — "Required", "Optional", a setting it was taken at. Absent, none. */
  caption?: ReactNode;
  /** What the picture should show, under the preview. Absent, none. */
  help?: ReactNode;
  /** The picture chosen, or `undefined` while the slot is empty. Its preview is an object URL, revoked when it goes. */
  file: File | undefined;
  /** The preview's alternative text ("Preview of the front view"). */
  previewAlt: string;
  /** The file types offered and taken from a drop — `"image/*"`, `".png"`, or a list. */
  accept: string | readonly string[];
  /** A picture chosen or dropped — one file, of the accepted types. */
  onFile: (file: File) => void;
  /** The choose button's words while the slot is empty ("Choose a picture"). */
  chooseLabel: VisibleLabel;
  /** Its words while a picture is in it ("Replace"). Absent, `chooseLabel`. */
  replaceLabel?: VisibleLabel;
  /** More buttons after choose and remove (a camera's). Absent, none. */
  actions?: ReactNode;
  /** The preview's shape, a CSS `aspect-ratio` (`"4 / 3"`). Absent, square. */
  aspectRatio?: string;
  disabled?: boolean;
  /** The tile's test id; the parts `-preview`, `-name`, `-choose` (its input `-choose-input`), `-remove`. */
  testId: string;
};


/**
 * **A titled tile for one picture**: its heading and a caption, the picture
 * once chosen (or a sunken square until then), what it should show, the
 * file's name, and the buttons to choose, replace or remove it. A picture may
 * also be dropped on the tile — a pointer's shortcut; the choose button is the
 * keyboard's way. The host holds the file; the tile only shows it.
 */
function ImageSlot({
  title,
  headingComponent = "h2",
  caption,
  help,
  file,
  previewAlt,
  accept,
  onFile,
  chooseLabel,
  replaceLabel,
  onRemove,
  removeLabel,
  actions,
  aspectRatio = "1",
  disabled = false,
  testId,
}: ImageSlotProps) {
  const headingId = useId();
  const removeId = useId();
  const previewRef = useRef<HTMLImageElement>(null);
  // The preview's source is an object URL made for the file shown and revoked when it changes or goes — set on the
  // element itself, the browser's resource being the outside system this effect keeps in step.
  useEffect(() => {
    const image = previewRef.current;
    if (file === undefined || image === null) return undefined;
    const url = URL.createObjectURL(file);
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const [dragging, setDragging] = useState(false);
  const droppable = !disabled;
  return (
    <Paper
      variant="outlined"
      role="group"
      aria-labelledby={headingId}
      data-testid={testId}
      data-dragging={dragging || undefined}
      onDragOver={(event) => {
        if (!droppable) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const dropped = event.dataTransfer.files?.[0];
        if (droppable && dropped !== undefined && acceptsFile(dropped, accept)) onFile(dropped);
      }}
      sx={{ p: 2, height: "100%", display: "flex", flexDirection: "column", gap: 1.5, borderColor: dragging ? "primary.main" : undefined }}
    >
      <Box>
        <Typography variant="subtitle2" component={headingComponent} id={headingId} sx={{ m: 0 }}>
          {title}
        </Typography>
        {caption !== undefined && (
          <Typography variant="caption" component="p" sx={{ color: "text.secondary", m: 0 }}>
            {caption}
          </Typography>
        )}
      </Box>
      <Box sx={{ aspectRatio, borderRadius: 1, overflow: "hidden", bgcolor: "background.sunken" }}>
        {file !== undefined && (
          <Box component="img" ref={previewRef} alt={previewAlt} data-testid={`${testId}-preview`} sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
        )}
      </Box>
      {help !== undefined && (
        <Typography variant="body2" sx={{ color: "text.secondary", flexGrow: 1 }}>
          {help}
        </Typography>
      )}
      {file !== undefined && (
        <Typography variant="caption" dir="auto" data-testid={`${testId}-name`} sx={{ wordBreak: "break-all" }}>
          {file.name}
        </Typography>
      )}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        <FileInputButton
          label={file !== undefined ? (replaceLabel ?? chooseLabel) : chooseLabel}
          accept={accept}
          onFiles={([picked]) => onFile(picked)}
          variant={file !== undefined ? "outlined" : "contained"}
          size="small"
          disabled={disabled}
          testId={`${testId}-choose`}
        />
        {file !== undefined && onRemove !== undefined && (
          <Button
            size="small"
            id={removeId}
            aria-labelledby={`${removeId} ${headingId}`}
            onClick={onRemove}
            disabled={disabled}
            data-testid={`${testId}-remove`}
          >
            {removeLabel}
          </Button>
        )}
        {actions}
      </Stack>
    </Paper>
  );
}

export default ImageSlot;
