import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import RadioGroupField, { type RadioGroupFieldProps } from "./RadioGroupField";

const CHOICES = [
  { value: "merge", label: "Merge" },
  { value: "override", label: "Override" },
  { value: "skip", label: "Skip" },
];

const HELP: Record<string, string> = {
  merge: "The file's records join the folder; a record already here is kept as it is.",
  override: "The folder's records go, and the file's come in.",
  skip: "Nothing of the file's goes into the folder.",
};

const live = (props: Partial<RadioGroupFieldProps>, initial = "merge") => (
  <WithState initial={initial}>
    {(value, setValue) => (
      <RadioGroupField label="2 folders are here already" options={CHOICES} value={value} onChange={setValue} testId="gallery-radio-group" {...props} />
    )}
  </WithState>
);

const gallery: GalleryModule = {
  section: "forms",
  group: "choices",
  title: "RadioGroupField",
  demos: [
    { name: "In a row, small (the default size) — the arrow keys move the choice", render: () => live({ row: true }) },
    {
      name: "With a help caption that follows the choice",
      render: () => (
        <WithState initial="merge">
          {(value, setValue) => (
            <RadioGroupField
              label="What a clash does"
              options={CHOICES}
              value={value}
              onChange={setValue}
              help={HELP[value]}
              row
              testId="gallery-radio-group-help"
            />
          )}
        </WithState>
      ),
    },
    { name: "One under another, medium", render: () => live({ size: "medium", label: "Theme" }) },
    {
      name: "Cards — each choice outlined, a preview after its words, the chosen one's outline primary",
      render: () =>
        live(
          {
            look: "cards",
            label: "Theme",
            testId: "gallery-radio-group-cards",
            options: [
              { value: "light", label: "Light", preview: <Box sx={{ width: 56, height: 32, borderRadius: 0.5, border: 1, borderColor: "divider", bgcolor: "background.paper" }} /> },
              { value: "sunken", label: "Sunken", preview: <Box sx={{ width: 56, height: 32, borderRadius: 0.5, border: 1, borderColor: "divider", bgcolor: "background.sunken" }} /> },
              { value: "primary", label: "ראשי", preview: <Box sx={{ width: 56, height: 32, borderRadius: 0.5, bgcolor: "primary.main" }} /> },
            ],
          },
          "light",
        ),
    },
    {
      name: "A choice off, and the whole group off",
      render: () => (
        <>
          {live({ options: [...CHOICES.slice(0, 2), { value: "skip", label: "Skip", disabled: true }], row: true, testId: "gallery-radio-group-one-off" })}
          {live({ disabled: true, row: true, label: "Locked while importing", testId: "gallery-radio-group-off" })}
        </>
      ),
    },
  ],
};

export default gallery;
