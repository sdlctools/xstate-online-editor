import Chip from "@mui/material/Chip";
import { useTranslation } from "react-i18next";

import type { ItemStatus } from "../../data/sampleItems";

/** A status's colour — a palette name, so every theme and scheme recolours it. */
const STATUS_COLOR: Record<ItemStatus, "success" | "info" | "default"> = {
  active: "success",
  draft: "info",
  archived: "default",
};

/** An item's status as a chip, its word from the catalog. */
export function StatusChip({ status }: { status: ItemStatus }) {
  const { t } = useTranslation();
  return <Chip size="small" variant="outlined" color={STATUS_COLOR[status]} label={t(`items.status.${status}`)} />;
}

/** A date in the reader's language — `Intl`, not a hand-made format. */
export function FormattedDate({ iso }: { iso: string }) {
  const { i18n } = useTranslation();
  return (
    <time dateTime={iso}>
      {new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).format(new Date(iso))}
    </time>
  );
}
