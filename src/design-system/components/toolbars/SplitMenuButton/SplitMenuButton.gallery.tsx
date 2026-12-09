import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import ComputerIcon from "@mui/icons-material/Computer";
import InsertLinkIcon from "@mui/icons-material/InsertLink";
import LanguageIcon from "@mui/icons-material/Language";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";

import type { GalleryModule } from "../../../gallery/types";
import WithState from "../../../gallery/WithState";
import SplitMenuButton from "./SplitMenuButton";

const SIGN_IN = [
  { id: "login", label: "Log in" },
  { id: "register", label: "Register" },
];

const LANGUAGES = [
  { id: "en", label: "[EN] English" },
  { id: "he", label: "[HE] עברית" },
];

const gallery: GalleryModule = {
  section: "toolbars",
  group: "actions",
  title: "SplitMenuButton",
  demos: [
    {
      name: "The entry picked becomes the button's action (Log in ▾)",
      render: () => (
        <WithState initial={{ mode: "login", pressed: "" }}>
          {(state, setState) => (
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <SplitMenuButton
                label={SIGN_IN.find((option) => option.id === state.mode)?.label ?? ""}
                startIcon={<AccountCircleIcon />}
                onClick={() => setState({ ...state, pressed: state.mode })}
                menuLabel="Sign-in options"
                options={SIGN_IN.map((option) => ({ ...option, selected: option.id === state.mode }))}
                onSelect={(id) => setState({ ...state, mode: id })}
                testId="gallery-split-login"
              />
              <Typography variant="body2" color="text.secondary">
                {state.pressed === "" ? "Nothing pressed yet." : `Pressed: ${state.pressed}`}
              </Typography>
            </Box>
          )}
        </WithState>
      ),
    },
    {
      name: "An entry acts at once (a language ▾, Hebrew among them)",
      render: () => (
        <WithState initial="en">
          {(language, setLanguage) => (
            <SplitMenuButton
              label={language}
              startIcon={<LanguageIcon />}
              onClick={() => {}}
              menuLabel="Language"
              options={LANGUAGES.map((option) => ({ ...option, selected: option.id === language }))}
              onSelect={setLanguage}
              testId="gallery-split-language"
            />
          )}
        </WithState>
      ),
    },
    {
      name: "Contained, large, the width of its column",
      render: () => (
        <Box sx={{ maxWidth: 280 }}>
          <SplitMenuButton
            label="New image"
            startIcon={<AddPhotoAlternateIcon />}
            onClick={() => {}}
            menuLabel="Where the image comes from"
            options={[
              { id: "pc", label: "From this computer", icon: <ComputerIcon fontSize="small" /> },
              { id: "url", label: "From a link", icon: <InsertLinkIcon fontSize="small" /> },
              { id: "library", label: "Media library", icon: <PhotoLibraryIcon fontSize="small" />, disabled: true },
            ]}
            onSelect={() => {}}
            variant="contained"
            color="info"
            size="large"
            fullWidth
            testId="gallery-split-new-image"
          />
        </Box>
      ),
    },
    {
      name: "Disabled",
      render: () => (
        <SplitMenuButton
          label="Log in"
          startIcon={<AccountCircleIcon />}
          onClick={() => {}}
          menuLabel="Sign-in options"
          options={SIGN_IN}
          onSelect={() => {}}
          disabled
          testId="gallery-split-disabled"
        />
      ),
    },
  ],
};

export default gallery;
