import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";

import { visuallyHidden } from "../../../design-system/components/a11y";
import type { StartFormApi } from "./useStart";

/**
 * **The Start with… tab's words, and its mark**: a dot while the run was started with values of the reader's, a warning
 * sign while values were dropped and the tab has not been told so (its notice closed); each said after the name, for a
 * screen reader, and in a tooltip.
 */
export default function StartTabLabel({ form }: { form: StartFormApi }) {
  const { t } = useTranslation();
  const mark = form.dropped.length > 0 ? "dropped" : form.chosen > 0 ? "yours" : null;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }} title={mark === null ? undefined : t(`machines.start.mark.${mark}`)} data-mark={mark ?? undefined}>
      {t("machines.playgroundTabs.tabs.start")}
      {mark === "yours" && <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "primary.main" }} />}
      {mark === "dropped" && <WarningAmberRounded aria-hidden sx={{ fontSize: 16, color: "warning.main" }} />}
      {mark !== null && (
        <Box component="span" sx={visuallyHidden}>
          {t(`machines.start.mark.${mark}`)}
        </Box>
      )}
    </Box>
  );
}
