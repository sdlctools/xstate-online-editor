import Button from "@mui/material/Button";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import ViewListIcon from "@mui/icons-material/ViewList";
import ViewModuleIcon from "@mui/icons-material/ViewModule";

import { SelectField } from "../../../components/forms";
import { IconAction, ToggleIconAction, ViewToggle } from "../../../components/toolbars";
import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import type { PatternSectionId } from "../../sections";
import ListToolbar from "./ListToolbar";

const KINDS = [
  { value: "report", label: "Reports" },
  { value: "invoice", label: "Invoices" },
  { value: "note", label: "Notes" },
];

const gallery: GalleryModule<PatternSectionId> = {
  section: "toolbars",
  title: "ListToolbar",
  demos: [
    {
      name: "A search, a select to narrow by, actions at the end",
      render: () => (
        <WithState initial={{ text: "", kind: "" }}>
          {(state, setState) => (
            <ListToolbar
              search={{ value: state.text, onChange: (text) => setState({ ...state, text }), placeholder: "Search…", clearLabel: "Clear the search" }}
              filters={
                <SelectField
                  label="Kind"
                  options={KINDS}
                  value={state.kind}
                  onChange={(kind) => setState({ ...state, kind })}
                  emptyOption="Any kind"
                  testId="gallery-list-toolbar-kind"
                />
              }
              actions={
                <>
                  <Button variant="outlined" startIcon={<CategoryOutlinedIcon />}>
                    Categories
                  </Button>
                  <Button variant="outlined" startIcon={<AddRoundedIcon />}>
                    New entry
                  </Button>
                  <IconAction label="Settings" onClick={() => {}} testId="gallery-list-toolbar-settings">
                    <SettingsOutlinedIcon />
                  </IconAction>
                </>
              }
              sticky={false}
              testId="gallery-list-toolbar-select"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "A visible search label and a favourites toggle",
      render: () => (
        <WithState initial={{ text: "", favourites: false }}>
          {(state, setState) => (
            <ListToolbar
              search={{
                value: state.text,
                onChange: (text) => setState({ ...state, text }),
                label: "Search the entries",
                clearLabel: "Clear the search",
              }}
              filters={
                <ToggleIconAction
                  label="Favourites"
                  showLabel
                  active={state.favourites}
                  onClick={() => setState({ ...state, favourites: !state.favourites })}
                  activeIcon={<StarIcon fontSize="small" />}
                  testId="gallery-list-toolbar-favourites"
                >
                  <StarBorderIcon fontSize="small" />
                </ToggleIconAction>
              }
              sticky={false}
              testId="gallery-list-toolbar-label"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "A Hebrew search, the views and a new entry",
      render: () => (
        <WithState initial={{ text: "", view: "grid" }}>
          {(state, setState) => (
            <ListToolbar
              search={{ value: state.text, onChange: (text) => setState({ ...state, text }), placeholder: "חיפוש…", clearLabel: "ניקוי החיפוש" }}
              actions={
                <>
                  <ViewToggle
                    value={state.view}
                    onChange={(view) => setState({ ...state, view })}
                    options={[
                      { value: "grid", label: "כרטיסים", icon: <ViewModuleIcon /> },
                      { value: "list", label: "רשימה", icon: <ViewListIcon /> },
                    ]}
                    ariaLabel="תצוגה"
                    testId="gallery-list-toolbar-view"
                  />
                  <IconAction label="רשומה חדשה" onClick={() => {}} testId="gallery-list-toolbar-new">
                    <AddRoundedIcon />
                  </IconAction>
                </>
              }
              sticky={false}
              testId="gallery-list-toolbar-he"
            />
          )}
        </WithState>
      ),
    },
  ],
};

export default gallery;
