import BarChartIcon from "@mui/icons-material/BarChart";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import WarningIcon from "@mui/icons-material/Warning";

import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import SectionedDialog from "./SectionedDialog";

const gallery: GalleryModule = {
  section: "dialogs",
  title: "SectionedDialog",
  demos: [
    {
      name: "A notice in sections — what the app stores",
      render: () => (
        <DialogFrame height={520}>
          {(dialogProps) => (
            <SectionedDialog
              open
              onClose={() => {}}
              title="Storage notice"
              closeLabel="Close"
              dialogProps={dialogProps}
              testId="gallery-sectioned-dialog"
              sections={[
                {
                  id: "notice",
                  icon: <PrivacyTipIcon color="primary" />,
                  title: "Local storage",
                  body: (
                    <p>
                      This application uses <b>the browser's local storage</b> (not cookies) to remember your preferences: no
                      tracking, no analytics, nothing that is not needed.
                    </p>
                  ),
                },
                {
                  id: "what",
                  icon: <BarChartIcon color="secondary" />,
                  title: "What we store",
                  body: (
                    <>
                      <p>For readers not signed in, only functional data that is not personal:</p>
                      <ul>
                        <li>the theme — light or dark</li>
                        <li>the language</li>
                        <li>whether the sidebar is folded</li>
                      </ul>
                    </>
                  ),
                },
                { id: "purpose", icon: <VerifiedUserIcon color="success" />, title: "Purpose", body: <p>Strictly necessary to remember your preferences.</p> },
                { id: "details", icon: <WarningIcon color="warning" />, title: "Technical details", body: <p>Kept until you delete it in your browser.</p> },
              ]}
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "In Hebrew, two sections",
      render: () => (
        <DialogFrame height={400}>
          {(dialogProps) => (
            <SectionedDialog
              open
              onClose={() => {}}
              title="הודעת אחסון"
              closeLabel="סגירה"
              dialogProps={dialogProps}
              testId="gallery-sectioned-dialog-he"
              sections={[
                { id: "what", icon: <BarChartIcon color="secondary" />, title: "מה נשמר", body: <p>ערכת הנושא והשפה בלבד, בדפדפן שלך.</p> },
                { id: "purpose", icon: <VerifiedUserIcon color="success" />, title: "למה", body: <p>כדי לזכור את ההעדפות שלך בביקור הבא.</p> },
              ]}
            />
          )}
        </DialogFrame>
      ),
    },
  ],
};

export default gallery;
