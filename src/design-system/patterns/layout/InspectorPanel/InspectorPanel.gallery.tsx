import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import { StateBadge } from "../../../components/feedback";
import { SearchField } from "../../../components/forms";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import type { PatternSectionId } from "../../sections";
import SplitPanes from "../SplitPanes/SplitPanes";
import InspectorPanel from "./InspectorPanel";

const body = (words: string) => <Typography variant="body2">{words}</Typography>;

const gallery: GalleryModule<PatternSectionId> = {
  section: "layout",
  title: "InspectorPanel",
  demos: [
    {
      name: "Three tabs in SplitPanes' end pane, a Hebrew title, a state at the header's end",
      render: () => (
        <WithState initial="overview">
          {(tab, setTab) => (
            <Box sx={{ height: 320, border: "1px solid", borderColor: "divider" }}>
              <SplitPanes
                start={<Box sx={{ p: 2 }}>{body("The list.")}</Box>}
                middle={<Box sx={{ p: 2 }}>{body("Pick an entry to inspect it.")}</Box>}
                end={
                  <InspectorPanel
                    title="דוח רבעוני"
                    subtitle="Updated 12 March"
                    headerEnd={<StateBadge state="running" label="Running" testId="gallery-inspector-state" />}
                    tabs={[
                      { id: "overview", label: "Overview", content: body("Its state, its owner and its dates.") },
                      { id: "history", label: "History", content: body("Every change, newest first.") },
                      { id: "notes", label: "Notes", content: body("What the readers wrote.") },
                    ]}
                    tab={tab}
                    onTabChange={setTab}
                    onClose={() => {}}
                    closeLabel="Close"
                    ariaLabel="Details"
                    tabsLabel="Sections"
                    testId="gallery-inspector"
                  />
                }
                startSeparatorLabel="Resize the list"
                endSeparatorLabel="Resize the details"
                testId="gallery-inspector-panes"
              />
            </Box>
          )}
        </WithState>
      ),
    },
    {
      name: "Uncontrolled, no close button, an h3",
      render: () => (
        <Box sx={{ height: 240, maxWidth: 380, border: "1px solid", borderColor: "divider" }}>
          <InspectorPanel
            title="Invoice 12"
            headingLevel={3}
            tabs={[
              { id: "overview", label: "Overview", content: body("The invoice and its lines.") },
              { id: "payments", label: "Payments", content: body("What was paid, and when.") },
            ]}
            closeLabel="Close"
            ariaLabel="Invoice details"
            tabsLabel="Sections"
            testId="gallery-inspector-plain"
          />
        </Box>
      ),
    },
    {
      name: "Escape in the search clears it; Escape again closes the panel",
      render: () => (
        <WithState initial={{ open: true, text: "march" }}>
          {(state, setState) =>
            state.open ? (
              <Box sx={{ height: 240, maxWidth: 380, border: "1px solid", borderColor: "divider" }}>
                <InspectorPanel
                  title="Filters"
                  tabs={[
                    {
                      id: "search",
                      label: "Search",
                      content: (
                        <SearchField
                          value={state.text}
                          onChange={(text) => setState({ ...state, text })}
                          placeholder="Search…"
                          clearLabel="Clear the search"
                          testId="gallery-inspector-search"
                        />
                      ),
                    },
                  ]}
                  onClose={() => setState({ ...state, open: false })}
                  closeLabel="Close"
                  ariaLabel="Filters"
                  tabsLabel="Sections"
                  testId="gallery-inspector-escape"
                />
              </Box>
            ) : (
              <Button variant="outlined" onClick={() => setState({ open: true, text: "march" })}>
                Open the panel again
              </Button>
            )
          }
        </WithState>
      ),
    },
  ],
};

export default gallery;
