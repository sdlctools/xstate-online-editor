import AddRoundedIcon from "@mui/icons-material/AddRounded";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Link as RouterLink } from "react-router";
import { useTranslation } from "react-i18next";

import { sampleItems } from "../../data/sampleItems";
import ScreenHeader from "../shared/ScreenHeader";
import { FormattedDate, StatusChip } from "./itemFormat";

/**
 * **Example: a list screen** (`/items`). A table whose names link to each
 * record's own page (`/items/:itemId`, a route with no sidebar entry), and
 * an action in the header. Names are data, so each cell carries `dir="auto"`.
 */
export default function ItemsMain() {
  const { t } = useTranslation();

  return (
    <>
      <ScreenHeader
        title={t("pages.items")}
        subtitle={t("items.intro")}
        actions={
          <Button variant="contained" startIcon={<AddRoundedIcon />} component={RouterLink} to="/items/new">
            {t("nav.newItem")}
          </Button>
        }
      />
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>{t("items.columns.name")}</TableCell>
              <TableCell>{t("items.columns.status")}</TableCell>
              <TableCell>{t("items.columns.updated")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sampleItems.map((item) => (
              <TableRow key={item.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/items/${item.id}`} dir="auto">
                    {item.name}
                  </Link>
                </TableCell>
                <TableCell>
                  <StatusChip status={item.status} />
                </TableCell>
                <TableCell>
                  <FormattedDate iso={item.updated} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}
