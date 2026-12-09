import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import FormSteps from "./FormSteps";

const STEPS = [
  { id: "details", label: "Details" },
  { id: "members", label: "Members" },
  { id: "review", label: "Review", note: "Optional" },
];

const gallery: GalleryModule = {
  section: "navigation",
  group: "wayfinding",
  title: "FormSteps",
  demos: [
    {
      name: "A wizard of three steps (the words go under the dots on a narrow window)",
      render: () => (
        <WithState initial={0}>
          {(active, setActive) => (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 600 }}>
              <FormSteps steps={STEPS} active={active} ariaLabel="Steps" doneLabel="done" testId="gallery-form-steps" />
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button size="small" disabled={active === 0} onClick={() => setActive(active - 1)}>
                  Back
                </Button>
                <Button size="small" variant="outlined" disabled={active === STEPS.length} onClick={() => setActive(active + 1)}>
                  Next
                </Button>
              </Box>
            </Box>
          )}
        </WithState>
      ),
    },
    {
      name: "A step gone wrong, in Hebrew",
      render: () => (
        <Box sx={{ maxWidth: 600 }}>
          <FormSteps
            steps={[
              { id: "details", label: "פרטים" },
              { id: "members", label: "חברים", error: true },
              { id: "review", label: "סקירה" },
            ]}
            active={1}
            ariaLabel="שלבים"
            doneLabel="הושלם"
            testId="gallery-form-steps-error"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
