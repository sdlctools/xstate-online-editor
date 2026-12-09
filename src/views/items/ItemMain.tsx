import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { Link as RouterLink, useParams } from "react-router";
import { useTranslation } from "react-i18next";

import { itemById } from "../../data/sampleItems";
import { usePageTitle } from "../main/pageTitle";
import ScreenHeader from "../shared/ScreenHeader";
import { FormattedDate, StatusChip } from "./itemFormat";

/** "Back" points the way the reader reads: left in English, right in Hebrew. MUI's icons do not flip by themselves. */
function BackIcon() {
  const { direction } = useTheme();
  return <ArrowBackRoundedIcon sx={direction === "rtl" ? { transform: "scaleX(-1)" } : undefined} />;
}

/**
 * **Example: a record's own page** (`/items/:itemId`) — a route with no
 * sidebar entry, reached from the list. It tells the shell the record's name
 * (`usePageTitle`), so the page title reads "First item — Item — My App",
 * and handles an id that names nothing.
 */
export default function ItemMain() {
  const { t } = useTranslation();
  const { itemId } = useParams();
  const item = itemById(itemId);
  // Above the early return, with whatever is known so far.
  usePageTitle(item?.name);

  const back = (
    <Button component={RouterLink} to="/items" startIcon={<BackIcon />}>
      {t("items.back")}
    </Button>
  );

  if (item === undefined) {
    return (
      <>
        <ScreenHeader title={t("pages.item")} />
        <Typography sx={{ color: "text.secondary", mb: 2 }}>{t("items.notFound")}</Typography>
        {back}
      </>
    );
  }

  const rows = [
    { label: t("items.details.status"), value: <StatusChip status={item.status} /> },
    { label: t("items.details.updated"), value: <FormattedDate iso={item.updated} /> },
    { label: t("items.details.description"), value: <span dir="auto">{item.description}</span> },
  ];

  return (
    <>
      <ScreenHeader title={item.name} actions={back} />
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Box
          component="dl"
          sx={{ m: 0, display: "grid", gridTemplateColumns: "max-content 1fr", columnGap: 3, rowGap: 2, alignItems: "center" }}
        >
          {rows.map((row) => (
            <Box key={row.label} sx={{ display: "contents" }}>
              <Typography component="dt" sx={{ color: "text.secondary" }}>
                {row.label}
              </Typography>
              <Box component="dd" sx={{ m: 0 }}>
                {row.value}
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>
    </>
  );
}
