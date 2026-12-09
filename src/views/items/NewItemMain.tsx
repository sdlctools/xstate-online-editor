import { useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useTranslation } from "react-i18next";

import { useUnsavedWorkGuard } from "../main/unsavedWork";
import ScreenHeader from "../shared/ScreenHeader";

/**
 * **Example: a form** (`/items/new`). While a field holds anything, the
 * screen declares unsaved work (`useUnsavedWorkGuard`): a reload or a closed
 * tab asks first, and so does the language switch, which remounts the
 * screen. Saving (here: nothing is kept) clears the form and the guard.
 * The fields take `dir="auto"`, so text in either language reads its own way.
 */
export default function NewItemMain() {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  const dirty = name !== "" || description !== "";
  useUnsavedWorkGuard(dirty);

  const clear = () => {
    setName("");
    setDescription("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    setSaved(name.trim());
    clear();
  };

  return (
    <>
      <ScreenHeader title={t("pages.newItem")} subtitle={t("items.form.intro")} />
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 640 }}>
        <Stack component="form" spacing={2} onSubmit={submit} noValidate>
          {saved !== null && (
            <Alert severity="success" onClose={() => setSaved(null)}>
              {t("items.form.saved", { name: saved })}
            </Alert>
          )}
          <TextField
            label={t("items.form.name")}
            value={name}
            onChange={(event) => {
              setSaved(null);
              setName(event.target.value);
            }}
            required
            slotProps={{ htmlInput: { dir: "auto" } }}
          />
          <TextField
            label={t("items.form.description")}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            multiline
            minRows={3}
            slotProps={{ htmlInput: { dir: "auto" } }}
          />
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={name.trim() === ""}>
              {t("items.form.save")}
            </Button>
            <Button onClick={clear} disabled={!dirty}>
              {t("items.form.reset")}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </>
  );
}
