import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { useTranslation } from "react-i18next";

import ScreenHeader from "../shared/ScreenHeader";
import { navTree, type NavTreeNode } from "../main/navTree";

/** The first screen under a node: itself, or its first descendant that is one. */
const firstScreenOf = (node: NavTreeNode): string | undefined =>
  node.to ?? (node.children ?? []).map(firstScreenOf).find((to) => to !== undefined);

/**
 * **The home page**: what the app is for, and a card per top-level section of
 * the sidebar — read off the same tree, so a section added there shows here
 * with no edit.
 */
export default function HomeMain() {
  const { t } = useTranslation();
  const sections = navTree().filter((node) => !node.pinToBottom);

  return (
    <>
      <ScreenHeader title={t("app.brandText")} subtitle={t("home.intro")} />
      <Box
        component="ul"
        sx={{
          listStyle: "none",
          p: 0,
          m: 0,
          display: "grid",
          gap: 2,
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        }}
      >
        {sections.map((node) => {
          const to = firstScreenOf(node);
          if (to === undefined) return null;
          const Icon = node.icon;
          return (
            <Box component="li" key={node.id}>
              <Card variant="outlined" sx={{ height: "100%" }}>
                <CardActionArea component={RouterLink} to={to} sx={{ height: "100%" }}>
                  <CardContent sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <Icon sx={{ color: "primary.main" }} />
                    <Typography component="h2" sx={{ fontWeight: 700 }}>
                      {t(node.labelKey)}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Box>
          );
        })}
      </Box>
    </>
  );
}
