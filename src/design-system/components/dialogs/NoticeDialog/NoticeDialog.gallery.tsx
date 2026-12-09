import Box from "@mui/material/Box";

import { demoPreview } from "../../../gallery/demoPreview";
import DialogFrame from "../../../gallery/DialogFrame";
import type { GalleryModule } from "../../../gallery/types";
import NoticeDialog from "./NoticeDialog";

const noop = () => {};

const logo = <Box sx={{ width: 48, height: 48, borderRadius: 1.5, overflow: "hidden", boxShadow: 2 }}>{demoPreview}</Box>;

const gallery: GalleryModule = {
  section: "dialogs",
  title: "NoticeDialog",
  demos: [
    {
      name: "An early beta — a logo, a badge, what to expect",
      render: () => (
        <DialogFrame height={560}>
          {(dialogProps) => (
            <NoticeDialog
              open
              onDismiss={noop}
              title="This app is still in development"
              image={logo}
              badge="Early beta"
              intro="It works, but use it with caution."
              items={[
                { id: "local", icon: "💾", title: "Your data stays in this browser", text: "Nothing is sent to a server." },
                { id: "export", icon: "📦", title: "Export it now and then", text: "So clearing the browser loses nothing." },
                { id: "changes", icon: "🚧", title: "Things may change or break", text: "Screens and settings may move between versions." },
              ]}
              dismissLabel="Got it"
              dialogProps={dialogProps}
              testId="gallery-notice"
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "In Hebrew, no logo",
      render: () => (
        <DialogFrame height={440}>
          {(dialogProps) => (
            <NoticeDialog
              open
              onDismiss={noop}
              title="האפליקציה עדיין בפיתוח"
              badge="בטא מוקדמת"
              intro="היא עובדת, אבל כדאי להיזהר."
              items={[
                { id: "local", icon: "💾", title: "הנתונים נשמרים בדפדפן הזה", text: "שום דבר לא נשלח לשרת." },
                { id: "changes", icon: "🚧", title: "דברים עשויים להשתנות" },
              ]}
              dismissLabel="הבנתי"
              dialogProps={dialogProps}
              testId="gallery-notice-he"
            />
          )}
        </DialogFrame>
      ),
    },
    {
      name: "Plain — a title, a paragraph, one button",
      render: () => (
        <DialogFrame height={300}>
          {(dialogProps) => (
            <NoticeDialog open onDismiss={noop} title="Maintenance on Sunday" badgeIcon={null} dismissLabel="Don't show again" dialogProps={dialogProps} testId="gallery-notice-plain">
              The service is offline from 02:00 to 04:00.
            </NoticeDialog>
          )}
        </DialogFrame>
      ),
    },
  ],
};

export default gallery;
