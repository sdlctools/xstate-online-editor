import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";

import { StatusText } from "../design-system/components/feedback";
import { PickerList } from "../design-system/components/lists";
import { MDX_EDITOR_COMPONENTS } from "../views/blog/mdxEditorComponents";
import { componentLabelOf, componentsIn, elementAt, startAtCaret, type ContentElement } from "./contentElements";
import { COLUMNS, ELLIPSIS, MAIN_COLUMN, SIDE_COLUMN, TEXTAREA_SX } from "./dialogLayout";
import { SnippetPreview } from "./mdxPreview";
import SettingsForm from "./SettingsForm";
import { ElementEditor, ItemHead, SectionDialog } from "./SectionDialog";

const ID = "mdx-editor-components";
/** What the preview compiles ahead of a component: nothing — an embed reads no import. */
const NO_DEFINITIONS = { source: "", lines: 0 };

type ComponentsDialogProps = {
  open: boolean;
  onClose: () => void;
  /** The article's folder under `articles/` — where its imports resolve from. */
  folder: string;
  /** The article's content — its components. */
  body: string;
  /** Images written this session, by path under `articles/` — read before the build's glob has caught up. */
  attached: Readonly<Record<string, string>>;
  /** Where the caret is — the component it sits in opens first. */
  caret: number;
  /** Open on Add a component, whatever the article has. */
  startOnAdd?: boolean;
  /** Put the code into the content where the caret is. */
  onInsert: (code: string) => void;
  /** Put a component's new markup in place of `body.slice(start, end)`. */
  onApply: (start: number, end: number, code: string) => void;
  /** Take a component out of the content — asking first. */
  onRemove: (element: ContentElement) => void;
  /** Put the caret on a component in the content. */
  onShow: (start: number, end: number) => void;
  /** A component just put in, by where it starts — the list moves to it. */
  picked?: { seq: number; start: number };
  /** What the last action in the dialog came to. */
  message?: string;
};

/** The components Add offers: the app's registry, but what the Images dialog writes. */
const offered = () => MDX_EDITOR_COMPONENTS.filter((component) => component.viaImages !== true);

/**
 * **Add a component** — one of the app's embeds
 * (`views/blog/mdxEditorComponents.ts`), picked from the list, its markup in
 * a box to adjust, copy or insert where the caret is; beside it its
 * **Settings** (a form over its props, so nobody needs to know them:
 * `componentSettings.ts`) and the component rendered as the article will
 * render it.
 */
function AddComponentPane({ folder, attached, onInsert }: ComponentsDialogProps) {
  const components = offered();
  const [name, setName] = useState<string | undefined>(components[0]?.name);
  const entry = components.find((candidate) => candidate.name === name);
  const exampleCode = entry?.snippet() ?? "";

  // The code: the picked component's snippet, for the reader to adjust before copying or inserting it.
  const [code, setCode] = useState(exampleCode);
  const [seenName, setSeenName] = useState(name);
  const [copied, setCopied] = useState<"copied" | "failed">();
  if (name !== seenName) {
    setSeenName(name);
    setCode(exampleCode);
    setCopied(undefined);
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <>
      <Typography variant="subtitle1" component="h3" sx={{ flexShrink: 0, fontWeight: 600, px: 0.5 }}>
        Add a component
      </Typography>
      <Box sx={COLUMNS}>
        <Box sx={SIDE_COLUMN} data-testid={`${ID}-sidebar`}>
          <PickerList
            items={components.map((candidate) => ({
              id: candidate.name,
              label: candidate.label,
              caption: (
                <Box component="code" dir="ltr">
                  {`<${candidate.name}>`}
                </Box>
              ),
              icon: <WidgetsOutlinedIcon fontSize="small" />,
            }))}
            value={name ?? null}
            onChange={(id) => setName(id ?? undefined)}
            ariaLabel="The components"
            testId={`${ID}-catalog`}
          />
          {entry !== undefined && (
            <>
              <Typography variant="body2" color="text.secondary">
                {entry.summary}
              </Typography>
              <Typography variant="subtitle2" component="h4">
                Settings
              </Typography>
              <SettingsForm code={code} onCode={setCode} testId={`${ID}-settings`} />
            </>
          )}
        </Box>

        <Box sx={MAIN_COLUMN}>
          {entry === undefined ? (
            <StatusText tone="neutral" testId={`${ID}-pick`}>
              Pick a component: its code shows here, to adjust, copy or insert into the content, and the component under it.
            </StatusText>
          ) : (
            <>
              <Typography component="label" htmlFor={`${ID}-code`} variant="subtitle2">
                {`Code — <${entry.name}>`}
              </Typography>
              <Box
                component="textarea"
                id={`${ID}-code`}
                data-testid={`${ID}-code`}
                dir="ltr"
                spellCheck={false}
                value={code}
                onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => setCode(event.target.value)}
                sx={{ ...TEXTAREA_SX, flex: "none", minHeight: 72, height: 112 }}
              />
              <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
                <Button variant="contained" onClick={() => onInsert(code)} disabled={code.trim() === ""} data-testid={`${ID}-insert`}>
                  Insert into the content
                </Button>
                <Button startIcon={<ContentCopyRoundedIcon />} onClick={() => void copy()} disabled={code.trim() === ""} data-testid={`${ID}-copy`}>
                  Copy the code
                </Button>
                {copied !== undefined && (
                  <StatusText tone={copied === "copied" ? "success" : "error"} testId={`${ID}-copied`}>
                    {copied === "copied" ? "Copied." : "Could not copy — select the text instead."}
                  </StatusText>
                )}
              </Box>
              <Typography variant="subtitle2" component="h4" id={`${ID}-preview-label`}>
                Preview
              </Typography>
              <Box
                role="region"
                aria-labelledby={`${ID}-preview-label`}
                sx={{ flex: "1 0 240px", minHeight: 240, overflowY: "auto", p: 2, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.default" }}
              >
                <SnippetPreview source={code} folder={folder} attached={attached} testId={`${ID}-preview`} />
              </Box>
            </>
          )}
        </Box>
      </Box>
    </>
  );
}

/**
 * **Components** — the article's embeds and a new one, in one dialog:
 *
 * - **The article's components** — every self-closing element the app's
 *   registry names (`componentsIn`; an image is Images'), by its component
 *   and its first prop (the one the caret is in first). Chosen, one shows
 *   its settings as a form beside its code and the component rendered, and
 *   Apply puts the new markup in place of the old; it can be **shown in the
 *   content**, or **removed** from it.
 * - **Add a component** — picked from the registry and inserted where the
 *   caret is; the list then moves to it.
 */
function ComponentsDialog(props: ComponentsDialogProps) {
  const { open, onClose, body, caret, startOnAdd = false, folder, attached, onApply, onRemove, onShow, picked, message } = props;
  const elements = componentsIn(body);
  /** The component chosen, by where it starts — `null` for Add a component. */
  const [selected, setSelected] = useState<number | null>(() => (startOnAdd ? null : startAtCaret(elements, caret)));
  const [seenPick, setSeenPick] = useState(picked?.seq);
  if (picked !== undefined && picked.seq !== seenPick) {
    setSeenPick(picked.seq);
    setSelected(picked.start);
  }
  const element = elementAt(elements, selected);
  const label = element === undefined ? undefined : componentLabelOf(element.code);

  return (
    <SectionDialog
      open={open}
      onClose={onClose}
      title="Components"
      listLabel="The article's components"
      items={elements.map((candidate) => {
        const words = componentLabelOf(candidate.code);
        return {
          id: String(candidate.start),
          label: (
            <Box component="span" dir="ltr" sx={{ display: "block", minWidth: 0 }}>
              <Box component="code" title={`<${words.component}>`} sx={{ ...ELLIPSIS, fontWeight: 600 }}>
                {`<${words.component}>`}
              </Box>
              {words.reads !== undefined && (
                <Box component="span" title={words.reads} sx={{ ...ELLIPSIS, color: "text.secondary", typography: "body2" }}>
                  {words.reads}
                </Box>
              )}
            </Box>
          ),
        };
      })}
      emptyWords="None yet."
      addLabel="Add a component"
      selected={element === undefined ? null : String(element.start)}
      onSelect={(id) => setSelected(id === null ? null : Number(id))}
      paneLabel={label === undefined ? "Add a component" : `The component <${label.component}>${label.reads === undefined ? "" : ` — ${label.reads}`}`}
      message={message}
      testId={ID}
    >
      {element === undefined || label === undefined ? (
        <AddComponentPane {...props} />
      ) : (
        <>
          <ItemHead
            title={
              <Box component="code" dir="ltr">
                {`<${label.component}>`}
              </Box>
            }
            detail={label.reads === undefined ? undefined : <span dir="ltr">{label.reads}</span>}
            onShow={() => onShow(element.start, element.end)}
            onRemove={() => onRemove(element)}
            testId={ID}
          />
          <ElementEditor
            // A fresh form for each component, and once its new markup is in.
            key={`${element.start}:${element.code}`}
            code={element.code}
            onApply={(code) => onApply(element.start, element.end, code)}
            definitions={NO_DEFINITIONS}
            folder={folder}
            attached={attached}
            testId={`${ID}-component`}
          />
        </>
      )}
    </SectionDialog>
  );
}

export default ComponentsDialog;
