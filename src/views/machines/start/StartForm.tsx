import { Fragment, useRef, type FormEvent } from "react";
import ExpandLessRounded from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { InlineAlert } from "../../../design-system/components/feedback";
import { FieldLabel, SelectField, SwitchField, TextInputField } from "../../../design-system/components/forms";
import { differing, type FieldProblem, type FormField } from "./startForm";
import type { StartFormApi } from "./useStart";

/** A text that starts longer than this gets a box of several lines. */
const LINE = 40;
/** A field this narrow stands beside others in a group: a choice, a number, with a short label and nothing under it. */
const isCompact = (f: FormField) => (f.kind === "choice" || f.kind === "choices" || f.kind === "number") && f.label.length <= 14 && f.help === null && f.unchecked.length === 0 && rangeOf(f) === null;

/** A number's limits, when its schema has any. */
function rangeOf(f: FormField): { min: number | null; max: number | null } | null {
  if (f.kind !== "number") return null;
  const limit = (key: string) => (typeof f.schema[key] === "number" ? f.schema[key] : null);
  const [min, max] = [limit("minimum"), limit("maximum")];
  return min === null && max === null ? null : { min, max };
}

/** What is wrong with a field, in words; inside a list or a JSON field, where. */
function problemText({ is, than, at }: FieldProblem, t: TFunction): string {
  const words = is === "type" ? t(`machines.start.problems.types.${than}`) : t(`machines.start.problems.${is}`, { than });
  return at.length === 0 ? words : t("machines.start.problems.at", { at: at.map((p) => (typeof p === "number" ? p + 1 : p)).join(" › "), problem: words });
}

/** Short notes in a row, the machine's words and the app's each in its own direction. */
const Parts = ({ of }: { of: readonly string[] }) =>
  of.map((part, i) => (
    <Fragment key={part}>
      {i > 0 && " · "}
      <Box component="span" dir="auto" sx={{ unicodeBidi: "isolate" }}>
        {part}
      </Box>
    </Fragment>
  ));

type FieldsProps = { form: StartFormApi; testId: string };

/** The fields of an object: those narrow enough side by side, the others across. */
function Fields({ of, form, testId }: FieldsProps & { of: FormField }) {
  const inGroup = of.path.length > 0;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(88px, 1fr))",
        columnGap: 0.75,
        rowGap: inGroup ? 1.25 : 1.5,
        // Side by side a choice is narrow: its words smaller, and closer to its edges, so they fit whole.
        ...(inGroup && {
          "& .MuiInputBase-input": { fontSize: 14, py: 0.75 },
          "& .MuiSelect-select.MuiSelect-select": { paddingInlineStart: 1.25, paddingInlineEnd: 3 },
          "& .MuiSelect-icon": { insetInlineEnd: 2 },
        }),
      }}
    >
      {of.fields.map((f) => (
        <Box key={f.key} sx={{ minWidth: 0, gridColumn: inGroup && isCompact(f) ? undefined : "1 / -1" }}>
          {f.kind === "group" ? <Group f={f} form={form} testId={testId} /> : <Field f={f} form={form} testId={testId} />}
        </Box>
      ))}
    </Box>
  );
}

/** An object inside the input: its fields under its name. */
function Group({ f, form, testId }: FieldsProps & { f: FormField }) {
  const { t } = useTranslation();
  const problem = form.problems[f.key];
  const notes = [f.help, f.unchecked.length > 0 ? t("machines.start.unchecked", { keywords: f.unchecked.join(", ") }) : null].filter((x) => x !== null);
  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }} data-testid={`${testId}${f.key}`}>
      <FieldLabel component="legend">
        <span dir="auto">{f.label}</span>
      </FieldLabel>
      {notes.length > 0 && (
        <Typography variant="caption" component="p" sx={{ m: 0, mb: 1, color: "text.secondary" }}>
          <Parts of={notes} />
        </Typography>
      )}
      {problem !== undefined && (
        <Typography variant="caption" component="p" sx={{ m: 0, mb: 1, color: "error.main" }}>
          {problemText(problem, t)}
        </Typography>
      )}
      {/* Its label's line is close over its first fields' labels, which stand on their outlines. */}
      <Box sx={{ pt: 0.5 }}>
        <Fields of={f} form={form} testId={testId} />
      </Box>
    </Box>
  );
}

function Field({ f, form, testId }: FieldsProps & { f: FormField }) {
  const { t } = useTranslation();
  const typed = form.draft[f.key];
  const problem = form.problems[f.key];
  const range = rangeOf(f);
  const label = f.kind === "extra" ? t("machines.start.extra") : f.label === "" ? t("machines.start.whole") : f.label;
  const help = [
    f.help,
    range === null ? null : t(`machines.start.range.${range.min === null ? "max" : range.max === null ? "min" : "both"}`, range),
    f.kind === "json" ? t("machines.start.asJson") : f.kind === "list" ? t("machines.start.asLines") : f.kind === "extra" ? t("machines.start.extraHelp") : null,
    f.required || f.kind === "switch" || f.kind === "extra" ? null : t("machines.start.optional"),
    f.unchecked.length > 0 ? t("machines.start.unchecked", { keywords: f.unchecked.join(", ") }) : null,
  ].filter((x) => x !== null);
  const helperText = problem !== undefined ? problemText(problem, t) : help.length > 0 ? <Parts of={help} /> : undefined;
  const id = `${testId}${f.key}`;
  const common = { label: <span dir="auto">{label}</span>, helperText, testId: id };

  if (f.kind === "switch") return <SwitchField label={common.label} checked={typed === true} onChange={(on) => form.set(f.key, on)} size="small" help={helperText} testId={id} />;
  if (f.kind === "choice" || f.kind === "choices") {
    const select = { ...common, error: problem !== undefined, fullWidth: true, optionDir: "auto" as const, options: f.options.map((o) => ({ value: JSON.stringify(o), label: String(o) })) };
    return f.kind === "choices" ? (
      <SelectField {...select} multiple value={(typed as readonly string[] | undefined) ?? []} onChange={(v) => form.set(f.key, v)} />
    ) : (
      <SelectField {...select} value={String(typed ?? "")} onChange={(v) => form.set(f.key, v)} {...(f.required ? {} : { emptyOption: t("machines.start.none") })} />
    );
  }
  const code = f.kind === "json" || f.kind === "extra";
  const first = String(form.start.first[f.key] ?? "");
  const lines = code || f.kind === "list" || first.length > LINE || first.includes("\n");
  return (
    <TextInputField
      {...common}
      value={String(typed ?? "")}
      onChange={(v) => form.set(f.key, v)}
      error={problem !== undefined}
      multiline={lines}
      monospace={code}
      dir={code || f.kind === "number" ? "ltr" : "auto"}
      type={f.kind === "number" ? "number" : "text"}
      {...(f.kind === "number" ? { numberBounds: { ...(range?.min != null ? { min: range.min } : {}), ...(range?.max != null ? { max: range.max } : {}), step: f.schema.type === "integer" ? 1 : ("any" as const) } } : {})}
    />
  );
}

/**
 * **Start with…**, in the controls of a machine that says what its input is (`meta.input`, `useStart.ts`): a line that
 * says what the run started with — the machine's defaults, or how many values are the reader's — and opens the form.
 *
 * The form's fields are drawn from the schema (`startForm.ts`): an object's under its name, its choices and numbers
 * side by side, so a row holds a role. Over its two buttons it says what they do to the run: both start it again, with
 * what is typed, or with the machine's own defaults (the values chosen are then forgotten). A start folds the form and
 * gives its line the focus back; one refused goes to the first field that is wrong, each saying why.
 */
export default function StartForm({ form, eventsSent, testId }: { form: StartFormApi; /** How many events the run has had: what starting again loses. */ eventsSent: number; testId: string }) {
  const { t } = useTranslation();
  const line = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLFormElement>(null);
  const { start, open, dropped } = form;
  const bodyId = `${testId}-form`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form.submit()) {
      line.current?.focus();
      return;
    }
    // Once the problems are drawn.
    setTimeout(() => body.current?.querySelector<HTMLElement>('[aria-invalid="true"]:not([aria-hidden="true"])')?.focus());
  };

  const inUse = form.chosen > 0 ? t("machines.start.inUse.yours", { count: form.chosen }) : t(`machines.start.inUse.${form.hasDefaults ? "defaults" : "none"}`);
  return (
    <Box data-testid={testId} sx={{ border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "background.paper", minWidth: 0 }}>
      <Typography component="h3" sx={{ m: 0 }}>
        <ButtonBase
          ref={line}
          onClick={() => form.setOpen(!open)}
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          data-testid={`${testId}-toggle`}
          sx={(theme) => ({ width: "100%", px: 1.25, py: 0.75, gap: 1, borderRadius: 1, textAlign: "start", justifyContent: "flex-start", "&:focus-visible": { ...theme.mixins.focusRing } })}
        >
          <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
            <Box component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>
              {t("machines.start.title")}
            </Box>
            <Box component="span" sx={{ display: "block", fontSize: 12, lineHeight: 1.4, color: "text.secondary" }} data-testid={`${testId}-in-use`}>
              {form.edited ? t("machines.start.inUse.edited", { now: inUse }) : inUse}
            </Box>
          </Box>
          {open ? <ExpandLessRounded fontSize="small" /> : <ExpandMoreRounded fontSize="small" />}
        </ButtonBase>
      </Typography>
      {dropped.length > 0 && (
        <Box sx={{ px: 1, pb: 1 }}>
          <InlineAlert severity="warning" title={t("machines.start.dropped.title")} dense onClose={form.dismiss} testId={`${testId}-dropped`}>
            {t("machines.start.dropped.body")}
            <Box component="ul" sx={{ m: 0, mt: 0.5, paddingInlineStart: 2 }}>
              {dropped.map(({ name, problem }) => (
                <li key={`${name}-${problem.at.join()}`}>
                  <span dir="auto">{name === "" ? t("machines.start.whole") : name}</span>
                  {": "}
                  {problemText(problem, t)}
                </li>
              ))}
            </Box>
          </InlineAlert>
        </Box>
      )}
      {open && (
        <Box component="form" ref={body} id={bodyId} noValidate aria-label={t("machines.start.title")} onSubmit={submit} sx={{ px: 1.25, pt: 1, pb: 1.25, display: "flex", flexDirection: "column", gap: 1.5 }}>
          {start.form.kind === "group" ? (
            <>
              {start.form.unchecked.length > 0 && (
                <Typography variant="caption" component="p" sx={{ m: 0, color: "text.secondary" }}>
                  {t("machines.start.unchecked", { keywords: start.form.unchecked.join(", ") })}
                </Typography>
              )}
              <Fields of={start.form} form={form} testId={testId} />
            </>
          ) : (
            <Field f={start.form} form={form} testId={testId} />
          )}
          {form.tried && form.wrong > 0 && (
            <Typography role="alert" variant="body2" sx={{ color: "error.main" }} data-testid={`${testId}-wrong`}>
              {t("machines.start.wrong", { count: form.wrong })}
            </Typography>
          )}
          <Typography variant="caption" component="p" id={`${testId}-restarts`} sx={{ m: 0, color: "text.secondary" }} data-testid={`${testId}-restarts`}>
            {eventsSent === 0 ? t("machines.start.restarts.fresh") : t("machines.start.restarts.events", { count: eventsSent })}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Button type="submit" variant="contained" size="small" aria-describedby={`${testId}-restarts`} data-testid={`${testId}-submit`}>
              {t("machines.start.submit")}
            </Button>
            <Button
              variant="outlined"
              size="small"
              // Nothing of the reader's to undo.
              disabled={start.chosen === null && differing(start.form, form.draft, start.first) === 0}
              aria-describedby={`${testId}-restarts`}
              onClick={() => {
                form.useDefaults();
                line.current?.focus();
              }}
              data-testid={`${testId}-defaults`}
            >
              {t("machines.start.useDefaults")}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}
