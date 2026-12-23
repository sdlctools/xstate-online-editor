import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";

import { CodeBlock } from "../../../design-system/components/content";
import { InlineAlert, useSnackbar } from "../../../design-system/components/feedback";
import { EmptyState } from "../../../design-system/components/states";
import { PanelTabs, tabPanelProps } from "../../../design-system/components/tabs";
import { monospaceOf } from "../../../design-system/theme";
import type { PlaygroundSession } from "../playground/session";
import { json } from "./status";
import { branchOf, changeOf, childBefore, type Before, type Branch } from "./valueTreeModel";
import ValueTree from "./ValueTree";

export type ContextView = "tree" | "json";
const VIEWS: readonly ContextView[] = ["tree", "json"];
const ID = "playground-tabs-context";

/**
 * **The Context tab**: what the actor remembers now, in two tabs of its own: **Key-value** (`ValueTree`), a row per key
 * in the machine's order, what the last event changed marked and named over it; and **JSON**, all of it as text, in a
 * block that scrolls by itself, with a button that copies it. Which one is the page's (in its address), and so is what
 * is open in the first, so both outlive the tab, the events, Back and Reset. An actor with no context says so.
 *
 * The two views are agentic-state's context panel (`userapp/src/views/instances/InstanceContext.tsx`), where JSON comes
 * first and the input's schema is a third.
 */
export default function ContextTab({
  session,
  view,
  onView,
  open,
  onOpen,
}: {
  session: PlaygroundSession;
  view: ContextView;
  onView: (view: ContextView) => void;
  /** What is open in the key-value rows (`ValueTree`). */
  open: ReadonlySet<string>;
  onOpen: (open: ReadonlySet<string>) => void;
}) {
  const { t } = useTranslation();
  const { snapshot } = session;
  const context = snapshot?.context;
  const branch = branchOf(context);

  const panel = (): ReactNode => {
    if (snapshot === null) return <EmptyState testId={`${ID}-none`}>{t("machines.playground.panel.noState")}</EmptyState>;
    // XState gives a machine that declares none an empty object.
    if (context === undefined || context === null || branch?.entries.length === 0) return <EmptyState testId={`${ID}-none`}>{t("machines.context.none")}</EmptyState>;
    // A context that is no object is the machine's mistake: as text, it is still seen.
    if (view === "json" || branch === null) return <AsJson value={context} />;
    const was = session.contextBefore;
    const before = was === null ? undefined : { value: was.context };
    return (
      <Box sx={{ px: 2, py: 1.5 }}>
        <Changed branch={branch} before={before} />
        <ValueTree branch={branch} before={before} label={t("machines.playground.panel.contextLabel")} open={open} onOpen={onOpen} testId={`${ID}-tree`} />
      </Box>
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: { md: "100%" }, minHeight: 0 }}>
      <PanelTabs
        tabs={VIEWS.map((id) => ({ id, label: t(`machines.context.views.${id}`) }))}
        value={view}
        onChange={(id) => onView(id as ContextView)}
        fullWidth={false}
        ariaLabel={t("machines.context.views.label")}
        idPrefix={ID}
        testId={`${ID}-views`}
      />
      <Box
        {...tabPanelProps(ID, view)}
        // The rows scroll here, and may hold nothing the keyboard stops at.
        tabIndex={view === "tree" ? 0 : undefined}
        sx={(theme) => ({
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflowY: view === "tree" ? { md: "auto" } : undefined,
          "& > *": { flexShrink: view === "tree" ? 0 : undefined },
          "&:focus-visible": { ...theme.mixins.focusRing, outlineOffset: -2 },
        })}
      >
        {panel()}
      </Box>
    </Box>
  );
}

/** What the last event did here, over the rows: the keys it changed may be out of sight. */
function Changed({ branch, before }: { branch: Branch; before: Before }) {
  const { t } = useTranslation();
  const keys = branch.entries.filter(([key, value]) => {
    const { own, inside } = changeOf(childBefore(before, branch, key), value);
    return own !== null || inside;
  });
  return (
    <Typography variant="body2" component="p" role="status" sx={{ m: 0, mb: 1, color: "text.secondary" }} data-testid={`${ID}-changed`}>
      {t(before === undefined ? "machines.context.changed.start" : keys.length === 0 ? "machines.context.changed.nothing" : "machines.context.changed.keys")}
      {keys.length > 0 && (
        <>
          {" "}
          <Box component="span" dir="ltr" sx={{ fontFamily: monospaceOf, fontSize: 13, color: "text.primary", unicodeBidi: "isolate" }}>
            {keys.map(([key]) => key).join(" · ")}
          </Box>
        </>
      )}
    </Typography>
  );
}

function AsJson({ value }: { value: unknown }) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  let text: string;
  try {
    text = json(value);
  } catch (error) {
    // A value that holds itself, a bigint.
    return (
      <Box sx={{ p: 2 }}>
        <InlineAlert severity="warning" title={t("machines.context.notJson")} dense testId={`${ID}-not-json`}>
          <span dir="auto">{error instanceof Error ? error.message : String(error)}</span>
        </InlineAlert>
      </Box>
    );
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      show({ message: t("machines.context.copied"), severity: "success" });
    } catch {
      show({ message: t("machines.context.copyFailed"), severity: "error" });
    }
  };
  return (
    // Below `md` the page scrolls and its panes are as tall as what is in them: the block is held to the window there.
    <Box sx={{ p: 2, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 1.5, minHeight: 0, maxHeight: { xs: "75dvh", md: "none" } }}>
      <Button variant="outlined" size="small" onClick={() => void copy()} sx={{ alignSelf: "flex-start", flexShrink: 0 }} data-testid={`${ID}-copy`}>
        {t("machines.playground.panel.snapshot.copy")}
      </Button>
      <CodeBlock language="json" label={t("machines.playground.panel.contextLabel")} shrinks testId={ID}>
        {text}
      </CodeBlock>
    </Box>
  );
}
