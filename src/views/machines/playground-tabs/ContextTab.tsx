import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";

import { CodeBlock } from "../../../design-system/components/content";
import type { PlaygroundSession } from "../playground/session";
import { json } from "./status";

/** **The Context tab**: the actor's context as JSON (a code block: left to right whatever the language). */
export default function ContextTab({ session }: { session: PlaygroundSession }) {
  const { t } = useTranslation();
  return (
    <Box sx={{ p: 2 }}>
      <CodeBlock language="json" label={t("machines.playground.panel.contextLabel")} testId="playground-tabs-context">
        {json(session.snapshot?.context)}
      </CodeBlock>
    </Box>
  );
}
