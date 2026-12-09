import type { ReactElement, ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";

import type { VisibleLabel } from "../../../components/a11y";
import { KeyValueList } from "../../../components/lists";

/** The palette names a chip's colour comes from. */
export type DetailCardTone = "primary" | "secondary" | "success" | "warning" | "error" | "info";

/**
 * One fact of the record: what it is, with an optional icon, and its value —
 * one, in a chip, or several, a chip each (languages: he · en). `tone`
 * colours the value (a state: Active, in green). `dir` as `KeyValueList`'s.
 */
export type DetailCardFact = {
  id: string;
  icon?: ReactNode;
  label: VisibleLabel;
  value: VisibleLabel | readonly string[];
  tone?: DetailCardTone;
  dir?: "ltr" | "auto";
};

/** A chip in the row over the description (a kind, a shape). */
export type DetailCardTag = { id: string; label: VisibleLabel; icon?: ReactElement; outlined?: boolean };

/**
 * The card's picture: a URL with the words for what it shows (`""` when the
 * title says it), or a node of the host's in the picture's frame (a preview
 * it draws), or none.
 */
export type DetailCardPicture =
  | { image: string; imageAlt: string; media?: undefined }
  | { media: ReactNode; image?: undefined; imageAlt?: undefined }
  | { image?: undefined; imageAlt?: undefined; media?: undefined };

export type DetailCardProps = DetailCardPicture & {
  /** The record's name — a reader's words. It wraps: nothing of it is cut. */
  title: VisibleLabel;
  /** The title's heading level (default 3). */
  headingLevel?: 2 | 3 | 4;
  /** What it belongs to, as a chip under the name. */
  group?: VisibleLabel;
  /** The group chip's icon (a folder: `<FolderOpenIcon />`, which the chip sizes). Absent, the chip has none. */
  groupIcon?: ReactElement;
  /** Its state, as a coloured outlined chip under the name (public · private · draft). */
  status?: { label: VisibleLabel; tone: DetailCardTone };
  /** A line under the name: what it was made from, an address (a link). */
  caption?: ReactNode;
  /** The header's avatar: a picture, or an icon. Absent both, no avatar. */
  avatar?: string;
  avatarIcon?: ReactNode;
  /** The picture's frame, as CSS `aspect-ratio` (default `"1 / 1"`; `"2 / 1"` for a wide one). */
  imageRatio?: string;
  /** Chips over the description. */
  tags?: readonly DetailCardTag[];
  /** A few lines about it, muted — a reader's words, in their own direction. */
  description?: ReactNode;
  facts?: readonly DetailCardFact[];
  /** The facts' accessible name, when nothing on the card names them. */
  factsLabel?: string;
  /** At the card's foot, one action at the start and one at the end (`IconAction`s)… */
  startAction?: ReactNode;
  endAction?: ReactNode;
  /** …or one thing across the foot instead (a full-width button); it wins over the two. */
  footer?: ReactNode;
  /** The card's test id; the facts `<testId>-facts` (a value `<testId>-facts-<id>`), a tag `<testId>-tag-<id>`. */
  testId: string;
};

const isList = (value: VisibleLabel | readonly string[]): value is readonly string[] => Array.isArray(value);

/**
 * **A record as a card**: a header (an avatar, the name, a group chip, a
 * state chip, a line under it), an optional picture shown whole, tags, a
 * description, its facts as a `KeyValueList` (each value a chip, several
 * for a list), and its actions at the foot — a start and an end one, or one
 * thing across it. Everything but the name is optional; its words are the
 * host's.
 */
function DetailCard({
  title,
  headingLevel = 3,
  group,
  groupIcon,
  status,
  caption,
  avatar,
  avatarIcon,
  image,
  imageAlt,
  media,
  imageRatio = "1 / 1",
  tags = [],
  description,
  facts = [],
  factsLabel,
  startAction,
  endAction,
  footer,
  testId,
}: DetailCardProps) {
  const subheader =
    group === undefined && status === undefined && caption === undefined ? undefined : (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.25, mt: 0.25, minWidth: 0 }}>
        {group === undefined ? null : (
          <Chip size="small" icon={groupIcon} label={group} sx={{ maxWidth: "100%" }} />
        )}
        {status === undefined ? null : <Chip size="small" variant="outlined" color={status.tone} label={status.label} />}
        {caption === undefined ? null : (
          <Typography variant="body2" component="span" dir="auto" sx={{ color: "text.secondary", maxWidth: "100%", overflowWrap: "anywhere" }}>
            {caption}
          </Typography>
        )}
      </Box>
    );
  const hasAvatar = avatar !== undefined || avatarIcon !== undefined;
  return (
    <Card variant="outlined" data-testid={testId} sx={{ pt: 1, display: "flex", flexDirection: "column" }}>
      <CardHeader
        avatar={
          hasAvatar ? (
            <Avatar aria-hidden src={avatar} alt="">
              {avatarIcon}
            </Avatar>
          ) : undefined
        }
        title={title}
        subheader={subheader}
        slotProps={{
          title: { component: `h${headingLevel}`, variant: "body2", dir: "auto", sx: { fontWeight: 500, m: 0, overflowWrap: "anywhere" } },
          subheader: { component: "div" },
          content: { sx: { minWidth: 0 } },
        }}
        sx={{ pb: 1, mb: 1, borderBottom: "1px solid", borderColor: "divider" }}
      />
      {image === undefined && media === undefined ? null : (
        <Box data-testid={`${testId}-picture`} sx={{ aspectRatio: imageRatio, bgcolor: "background.paper", overflow: "hidden" }}>
          {image === undefined ? (
            media
          ) : (
            <Box component="img" src={image} alt={imageAlt} sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
          )}
        </Box>
      )}
      <CardContent sx={{ py: 1, flexGrow: 1, display: "flex", flexDirection: "column", gap: 1 }}>
        {tags.length === 0 ? null : (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {tags.map((tag) => (
              <Chip
                key={tag.id}
                size="small"
                variant={tag.outlined === true ? "outlined" : "filled"}
                icon={tag.icon}
                label={tag.label}
                data-testid={`${testId}-tag-${tag.id}`}
              />
            ))}
          </Box>
        )}
        {description === undefined ? null : (
          <Typography variant="body2" dir="auto" sx={{ color: "text.secondary" }}>
            {description}
          </Typography>
        )}
        {facts.length === 0 ? null : (
          <KeyValueList
            ariaLabel={factsLabel}
            rows={facts.map((fact) => ({
              id: fact.id,
              label:
                fact.icon === undefined ? (
                  fact.label
                ) : (
                  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, "& .MuiSvgIcon-root": { fontSize: 16 } }}>
                    <Box component="span" aria-hidden sx={{ display: "inline-flex" }}>
                      {fact.icon}
                    </Box>
                    {fact.label}
                  </Box>
                ),
              value: (
                <Box component="span" sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 0.5 }}>
                  {(isList(fact.value) ? fact.value : [fact.value]).map((value, index) => (
                    <Chip
                      key={index}
                      size="small"
                      variant={fact.tone === undefined ? "filled" : "outlined"}
                      color={fact.tone}
                      label={value}
                      // On the chip, not the row: a Hebrew value still keeps to the row's end.
                      dir={fact.dir}
                      sx={{ maxWidth: "100%" }}
                    />
                  ))}
                </Box>
              ),
            }))}
            testId={`${testId}-facts`}
          />
        )}
      </CardContent>
      {footer !== undefined ? (
        <CardActions sx={{ "& > *": { flex: "1 1 auto" } }}>{footer}</CardActions>
      ) : startAction === undefined && endAction === undefined ? null : (
        <CardActions disableSpacing sx={{ gap: 1, justifyContent: "space-between" }}>
          <Box>{startAction}</Box>
          <Box>{endAction}</Box>
        </CardActions>
      )}
    </Card>
  );
}

export default DetailCard;
