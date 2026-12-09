import Box from "@mui/material/Box";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import Checklist, { type ChecklistStep } from "./Checklist";

const STEPS: readonly ChecklistStep[] = [
  { id: "account", title: "Create the account", state: "done", stateLabel: "Done", detail: "Signed in as the owner." },
  { id: "profile", title: "Fill in the profile", state: "done", stateLabel: "Done" },
  {
    id: "import",
    title: "Import the data",
    state: "running",
    stateLabel: "Running",
    detail: "Reading 1,200 rows — a few minutes.",
  },
  {
    id: "invite",
    title: "Invite the team",
    state: "idle",
    stateLabel: "To do",
    detail: "Nobody else can see this space yet.",
    action: { label: "Invite people", link: { href: "#invite" } },
  },
  {
    id: "connect",
    title: "Connect the mailbox",
    state: "failed",
    stateLabel: "Failed",
    detail: "The server refused the password.",
    action: { label: "Try again", onClick: () => {} },
  },
];

const summary = (finished: number, total: number) => `${finished} of ${total} done`;

const gallery: GalleryModule = {
  section: "lists",
  title: "Checklist",
  demos: [
    {
      name: "Some steps done, one running, actions where there is something to do",
      render: () => (
        <Box sx={{ maxWidth: 640 }}>
          <Checklist steps={STEPS} summary={summary} ariaLabel="Setup steps" testId="gallery-checklist" />
        </Box>
      ),
    },
    {
      name: "Every step done: the steps fold behind Show",
      render: () => (
        <Box sx={{ maxWidth: 640 }}>
          <Checklist
            steps={STEPS.map((step) => ({ ...step, state: "done", stateLabel: "Done", action: undefined }))}
            summary={() => "All set"}
            foldWhenFinished={{ showLabel: "Show the steps", hideLabel: "Hide the steps" }}
            ariaLabel="Setup steps"
            testId="gallery-checklist-done"
          />
        </Box>
      ),
    },
    {
      name: "A skipped step counts as finished; the reader ticks the rest",
      render: () => (
        <WithState initial={new Set<string>(["b"])}>
          {(done, setDone) => {
            const steps: ChecklistStep[] = ["a", "b", "c"].map((id, index) => ({
              id,
              title: `Step ${index + 1}`,
              state: id === "a" ? "cancelled" : done.has(id) ? "done" : "waiting",
              stateLabel: id === "a" ? "Skipped" : done.has(id) ? "Done" : "Waiting",
              action: id === "a" || done.has(id) ? undefined : { label: "Mark as done", onClick: () => setDone(new Set([...done, id])) },
            }));
            return (
              <Box sx={{ maxWidth: 640 }}>
                <Checklist
                  steps={steps}
                  summary={summary}
                  isFinished={(step) => step.state === "done" || step.state === "cancelled"}
                  ariaLabel="Steps"
                  testId="gallery-checklist-live"
                />
              </Box>
            );
          }}
        </WithState>
      ),
    },
    {
      name: "Hebrew",
      render: () => (
        <Box sx={{ maxWidth: 640 }}>
          <Checklist
            steps={[
              { id: "a", title: "יצירת החשבון", state: "done", stateLabel: "הושלם" },
              { id: "b", title: "הזמנת הצוות", state: "idle", stateLabel: "לביצוע", detail: "אף אחד אחר עדיין לא רואה את המרחב.", action: { label: "הזמנה", onClick: () => {} } },
            ]}
            summary={(finished, total) => `${finished} מתוך ${total} הושלמו`}
            ariaLabel="שלבים"
            testId="gallery-checklist-he"
          />
        </Box>
      ),
    },
  ],
};

export default gallery;
