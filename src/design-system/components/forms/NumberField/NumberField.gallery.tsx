import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import NumberField from "./NumberField";

const kept = (value: number) => <Box sx={{ mt: 1, typography: "caption", color: "text.secondary" }}>Kept: {value}</Box>;

const gallery: GalleryModule = {
  section: "forms",
  group: "numbers",
  title: "NumberField",
  demos: [
    {
      name: "A length above zero (empty or 0: marked and explained, the last length kept)",
      render: () => (
        <Box sx={{ maxWidth: 220 }}>
          <WithState initial={90}>
            {(value, setValue) => (
              <>
                <NumberField label="Width" value={value} onChange={setValue} min={0} aboveMin unit="mm" invalidText="A length above zero." testId="gallery-number" />
                {kept(value)}
              </>
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "A count: whole numbers from 1 to 99, with a caption",
      render: () => (
        <Box sx={{ maxWidth: 220 }}>
          <WithState initial={6}>
            {(value, setValue) => (
              <>
                <NumberField
                  label="Copies"
                  value={value}
                  onChange={setValue}
                  integer
                  min={1}
                  max={99}
                  helperText="How many to make."
                  invalidText="A whole number from 1 to 99."
                  testId="gallery-number-count"
                />
                {kept(value)}
              </>
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Zero allowed, Hebrew words, its unit at the end",
      render: () => (
        <Box sx={{ maxWidth: 220 }}>
          <WithState initial={0}>
            {(value, setValue) => (
              <NumberField label="רדיוס פינה" value={value} onChange={setValue} min={0} unit="מ״מ" invalidText="אפס או יותר." testId="gallery-number-he" />
            )}
          </WithState>
        </Box>
      ),
    },
    {
      name: "Disabled",
      render: () => (
        <Box sx={{ maxWidth: 220 }}>
          <NumberField label="Width" value={120} onChange={() => {}} unit="mm" disabled invalidText="A length above zero." testId="gallery-number-off" />
        </Box>
      ),
    },
  ],
};

export default gallery;
