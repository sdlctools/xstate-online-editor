import { Fragment, useCallback, useRef, useState, type FormEvent } from "react";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { visuallyHidden } from "../../../design-system/components/a11y";
import { InlineAlert } from "../../../design-system/components/feedback";
import { FieldLabel, SelectField, SwitchField, TextInputField } from "../../../design-system/components/forms";
import { differing, type FieldProblem, type FormField } from "./inputForm";
import { tableOf, type InputTable } from "./inputTable";
import type { InputFormApi } from "./useInput";

/** A text that starts longer than this, or than the form is wide, gets a box of several lines. */
const LINE = 80;
const LETTER_PX = 8.5;
/** The form's own width at most: longer lines are harder to read, wider choices no easier to make. */
const FORM_WIDTH_PX = 760;
/** What a table's row names and each of its columns need; in less room its objects stand one under another. */
const ROW_NAME_PX = 112;
const COLUMN_PX = 116;
/** A field that takes a line of its own, however wide the form. */
const isWide = (f: FormField) => f.kind === "text" || f.kind === "list" || f.kind === "json" || f.kind === "extra" || f.kind === "group";

/** A number's limits, when its schema has any. */
function rangeOf(f: FormField): { min: number | null; max: number | null } | null {
  if (f.kind !== "number") return null;
  const limit = (key: string) => (typeof f.schema[key] === "number" ? f.schema[key] : null);
  const [min, max] = [limit("minimum"), limit("maximum")];
  return min === null && max === null ? null : { min, max };
}

/** What is said under a field while nothing is wrong with it. */
function notesOf(f: FormField, t: TFunction): string[] {
  const range = rangeOf(f);
  return [
    f.help,
    range === null ? null : t(`machines.input.range.${range.min === null ? "max" : range.max === null ? "min" : "both"}`, range),
    f.kind === "json" ? t("machines.input.asJson") : f.kind === "list" ? t("machines.input.asLines") : f.kind === "extra" ? t("machines.input.extraHelp") : null,
    f.required || f.kind === "switch" || f.kind === "extra" || f.kind === "group" ? null : t("machines.input.optional"),
    f.unchecked.length > 0 ? t("machines.input.unchecked", { keywords: f.unchecked.join(", ") }) : null,
  ].filter((x) => x !== null);
}

/** What is wrong with a field, in words; inside a list or a JSON field, where. */
function problemText({ is, than, at }: FieldProblem, t: TFunction): string {
  const words = is === "type" ? t(`machines.input.problems.types.${than}`) : t(`machines.input.problems.${is}`, { than });
  return at.length === 0 ? words : `${at.map((p) => (typeof p === "number" ? p + 1 : p)).join(" › ")}: ${words}`;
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

/** `room`: the form's width in px, 0 until it is measured. */
type FieldsProps = { form: InputFormApi; room: number; testId: string };

/**
 * The fields of an object: the plain ones first, those that need little width side by side; then the objects in it — those
 * of a like shape as one table, where there is room for its columns — each in the order it was written.
 */
function Fields({ of, ...rest }: FieldsProps & { of: FormField }) {
  const { room } = rest;
  const plain = of.fields.filter((f) => f.kind !== "group");
  const groups = of.fields.filter((f) => f.kind === "group");
  const table = tableOf(groups);
  const fits = table !== null && (room === 0 || room >= ROW_NAME_PX + COLUMN_PX * table.columns.length);
  const inTable = new Set(fits ? table.rows : []);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {plain.length > 0 && (
        <Box sx={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(min(${of.path.length > 0 ? 104 : 220}px, 100%), 1fr))`, columnGap: 1.5, rowGap: 2 }}>
          {plain.map((f) => (
            <Box key={f.key} sx={{ minWidth: 0, gridColumn: isWide(f) ? "1 / -1" : undefined }}>
              <Field f={f} {...rest} />
            </Box>
          ))}
        </Box>
      )}
      {groups.map((f) => (inTable.has(f) ? f === table!.rows[0] && <Table key={f.key} table={table!} {...rest} /> : <Group key={f.key} f={f} {...rest} />))}
    </Box>
  );
}

/** What is said of an object as a whole: its notes, and what is wrong with it. */
function About({ f, form }: { f: FormField; form: InputFormApi }) {
  const { t } = useTranslation();
  const notes = notesOf(f, t);
  const problem = form.problems[f.key];
  return (
    <>
      {notes.length > 0 && (
        <Typography variant="caption" component="p" sx={{ m: 0, color: "text.secondary", fontWeight: 400 }}>
          <Parts of={notes} />
        </Typography>
      )}
      {problem !== undefined && (
        <Typography variant="caption" component="p" sx={{ m: 0, color: "error.main", fontWeight: 400 }}>
          {problemText(problem, t)}
        </Typography>
      )}
    </>
  );
}

/** An object inside the input: its fields under its name. */
function Group({ f, ...rest }: FieldsProps & { f: FormField }) {
  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }} data-testid={`${rest.testId}${f.key}`}>
      <FieldLabel component="legend">
        <span dir="auto">{f.label}</span>
      </FieldLabel>
      <About f={f} form={rest.form} />
      {/* The legend's line is close over its first fields' labels, which stand on their outlines. */}
      <Box sx={{ pt: 0.75 }}>
        <Fields of={f} {...rest} />
      </Box>
    </Box>
  );
}

/** Objects of a like shape, a row each; a column's name, and what every field in it says alike, once over it. */
function Table({ table, form, room, testId }: FieldsProps & { table: InputTable }) {
  const { t } = useTranslation();
  const columns = table.columns.map(({ name, label }) => {
    const notes = table.rows.flatMap((row) => row.fields.filter((f) => f.name === name)).map((f) => notesOf(f, t));
    const alike = notes.every((n) => n.join() === notes[0].join());
    return { name, label, notes: alike ? notes[0] : [], alike };
  });
  return (
    <Box
      component="table"
      data-testid={`${testId}-table`}
      sx={{
        width: "100%",
        tableLayout: "fixed",
        borderCollapse: "collapse",
        "& th, & td": { textAlign: "start", verticalAlign: "top", p: 0, paddingInlineEnd: 1, py: 0.5, fontSize: 14 },
        "& th:last-child, & td:last-child": { paddingInlineEnd: 0 },
        "& thead th": { pb: 0.25, fontSize: 13, fontWeight: 600, color: "text.secondary", verticalAlign: "bottom" },
      }}
    >
      <thead>
        <tr>
          {/* Its own column's name is the group's, over the table: nothing to head it with. */}
          <Box component="td" sx={{ width: ROW_NAME_PX }} />
          {columns.map(({ name, label, notes }) => (
            <th key={name} scope="col">
              <span dir="auto">{label}</span>
              {notes.length > 0 && (
                <Typography variant="caption" component="p" sx={{ m: 0 }}>
                  <Parts of={notes} />
                </Typography>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.key} data-testid={`${testId}${row.key}`}>
            <th scope="row">
              {/* On the line of its fields' words. */}
              <Box sx={{ pt: "9px", fontWeight: 600, overflowWrap: "anywhere" }} dir="auto">
                {row.label}
              </Box>
              <About f={row} form={form} />
            </th>
            {columns.map(({ name, alike }) => {
              const f = row.fields.find((x) => x.name === name);
              return <td key={name}>{f !== undefined && <Field f={f} form={form} room={room} testId={testId} cell={{ row: row.label, notes: !alike }} />}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </Box>
  );
}

/** One value. In a table's `cell` its label is read, with its row's, and not drawn; its notes are drawn if its column's differ. */
function Field({ f, form, room, testId, cell }: FieldsProps & { f: FormField; cell?: { row: string; notes: boolean } }) {
  const { t } = useTranslation();
  const typed = form.draft[f.key];
  const problem = form.problems[f.key];
  const range = rangeOf(f);
  const label = f.kind === "extra" ? t("machines.input.extra") : f.label === "" ? t("machines.input.whole") : f.label;
  const notes = cell === undefined || cell.notes ? notesOf(f, t) : [];
  const helperText = problem !== undefined ? problemText(problem, t) : notes.length > 0 ? <Parts of={notes} /> : undefined;
  const id = `${testId}${f.key}`;
  const labelHidden = cell !== undefined;
  const common = { label: <span dir="auto">{labelHidden ? `${cell.row}: ${label}` : label}</span>, helperText, testId: id };

  if (f.kind === "switch") {
    const words = labelHidden ? <Box component="span" sx={visuallyHidden}>{common.label}</Box> : common.label;
    return <SwitchField label={words} checked={typed === true} onChange={(on) => form.set(f.key, on)} size="small" help={helperText} testId={id} />;
  }
  if (f.kind === "choice" || f.kind === "choices") {
    const select = { ...common, labelHidden, error: problem !== undefined, fullWidth: true, optionDir: "auto" as const, options: f.options.map((o) => ({ value: JSON.stringify(o), label: String(o) })) };
    return f.kind === "choices" ? (
      <SelectField {...select} multiple noneText={t("machines.input.noneChosen")} value={(typed as readonly string[] | undefined) ?? []} onChange={(v) => form.set(f.key, v)} />
    ) : (
      <SelectField {...select} value={String(typed ?? "")} onChange={(v) => form.set(f.key, v)} {...(f.required ? {} : { emptyOption: t("machines.input.none") })} />
    );
  }
  const code = f.kind === "json" || f.kind === "extra";
  const first = String(form.input.first[f.key] ?? "");
  const lines = code || f.kind === "list" || (!labelHidden && (first.length > LINE || (room > 0 && first.length * LETTER_PX > room - 32))) || first.includes("\n");
  return (
    <TextInputField
      {...common}
      labelHidden={labelHidden}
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

/** An element's width, now and as it changes, through a callback ref. */
function useWidth() {
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: HTMLElement | null) => {
    if (el === null) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [width, ref] as const;
}

/**
 * **The Input tab**, of a machine that says what its input is (`meta.input`, `useInput.ts`): what that is, what the
 * run started with, the form, and its two actions, which stay in sight under it while it scrolls.
 *
 * The form is drawn from the schema (`inputForm.ts`), whatever the machine: the plain values first, then the objects in
 * it, those of a like shape as one table (`inputTable.ts`) where the tab is wide enough, else one under another.
 *
 * Both actions start the run again, with what is typed or with the machine's own defaults (the values chosen are then
 * forgotten), and the line beside them says what that loses. The tab stays, and says there that it started; a start
 * refused goes to the first field that is wrong, each saying why.
 */
export default function InputTab({ form, eventsSent, testId }: { form: InputFormApi; /** How many events the run has had: what starting again loses. */ eventsSent: number; testId: string }) {
  const { t } = useTranslation();
  const body = useRef<HTMLFormElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const [room, measured] = useWidth();
  /** The start just made, told beside the buttons until something else happens: with whose values, and which one it was. */
  const [told, setTold] = useState<{ as: "yours" | "defaults" | "none"; n: number } | null>(null);
  const tell = (as: "yours" | "defaults" | "none") => setTold((last) => ({ as, n: (last?.n ?? 0) + 1 }));
  const { input, dropped } = form;
  const nothingOwn = input.chosen === null && differing(input.form, form.draft, input.first) === 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form.submit()) {
      tell(nothingOwn ? "defaults" : "yours");
      return;
    }
    // Once the problems are drawn.
    setTimeout(() => body.current?.querySelector<HTMLElement>('[aria-invalid="true"]:not([aria-hidden="true"])')?.focus());
  };
  const useDefaults = () => {
    form.useDefaults();
    // This button is off now: the keyboard goes on from the one beside it.
    submitButton.current?.focus();
    tell(form.hasDefaults ? "defaults" : "none");
  };

  const inUse = form.chosen > 0 ? t("machines.input.inUse.yours", { count: form.chosen }) : t(`machines.input.inUse.${form.hasDefaults ? "defaults" : "none"}`);
  return (
    <Box
      component="form"
      ref={body}
      noValidate
      aria-label={t("machines.input.title")}
      onSubmit={submit}
      data-testid={testId}
      // Below `md` the page scrolls and its panes are as tall as what is in them: here a window's height, so the actions
      // stay in sight.
      sx={{ display: "flex", flexDirection: "column", height: { xs: "calc(100dvh - 224px)", md: "100%" }, minHeight: { xs: 360, md: 0 } }}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, py: 2 }} data-testid={`${testId}-fields`}>
        <Box ref={measured} sx={{ maxWidth: FORM_WIDTH_PX, display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography variant="body2" data-testid={`${testId}-about`}>
            {t("machines.input.about")}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }} data-testid={`${testId}-in-use`}>
            {form.edited ? t("machines.input.inUse.edited", { now: inUse }) : inUse}
          </Typography>
          {dropped.length > 0 && (
            <InlineAlert severity="warning" title={t("machines.input.dropped.title")} dense onClose={form.dismiss} testId={`${testId}-dropped`}>
              {t("machines.input.dropped.body")}
              <Box component="ul" sx={{ m: 0, mt: 0.5, paddingInlineStart: 2 }}>
                {dropped.map(({ name, problem }) => (
                  <li key={`${name}-${problem.at.join()}`}>
                    <span dir="auto">{name === "" ? t("machines.input.whole") : name}</span>
                    {": "}
                    {problemText(problem, t)}
                  </li>
                ))}
              </Box>
            </InlineAlert>
          )}
          {input.form.kind === "group" ? (
            <>
              <About f={input.form} form={form} />
              <Fields of={input.form} form={form} room={room} testId={testId} />
            </>
          ) : (
            <Field f={input.form} form={form} room={room} testId={testId} />
          )}
        </Box>
      </Box>
      <Box sx={{ flexShrink: 0, px: 2, py: 1.25, borderBlockStart: "1px solid", borderColor: "divider", bgcolor: "background.paper" }} data-testid={`${testId}-actions`}>
        {form.tried && form.wrong > 0 && (
          <Typography role="alert" variant="body2" sx={{ color: "error.main", mb: 0.75 }} data-testid={`${testId}-wrong`}>
            {t("machines.input.wrong", { count: form.wrong })}
          </Typography>
        )}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.75 }}>
          <Button ref={submitButton} type="submit" variant="contained" size="small" aria-describedby={`${testId}-restarts`} data-testid={`${testId}-submit`}>
            {t("machines.input.submit")}
          </Button>
          <Button
            variant="outlined"
            size="small"
            // Nothing of the reader's to undo.
            disabled={nothingOwn}
            aria-describedby={`${testId}-restarts`}
            onClick={useDefaults}
            data-testid={`${testId}-defaults`}
          >
            {t("machines.input.useDefaults")}
          </Button>
          <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
            {/* There all along, so a screen reader hears it filled. */}
            <Box role="status" data-testid={`${testId}-started`}>
              {told !== null && !form.edited && eventsSent === 0 && (
                <Typography key={told.n} variant="body2" component="p" sx={{ m: 0, display: "flex", alignItems: "center", gap: 0.5, fontWeight: 600 }}>
                  <CheckCircleOutlineRounded aria-hidden sx={{ fontSize: 18, color: "success.main" }} />
                  {t(`machines.input.started.${told.as}`)}
                </Typography>
              )}
            </Box>
            <Typography variant="caption" component="p" id={`${testId}-restarts`} sx={{ m: 0, color: "text.secondary" }} data-testid={`${testId}-restarts`}>
              {eventsSent === 0 ? t("machines.input.restarts.fresh") : t("machines.input.restarts.events", { count: eventsSent })}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
