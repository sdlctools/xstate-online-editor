import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "../../../design-system/components/dialogs";
import { TextInputField } from "../../../design-system/components/forms";

/**
 * **A name asked for** — a new file's, a file's new one, the project's, the folder it moves to — in the design
 * system's confirm dialog: the field, what is wrong with it (said under it once something is typed, else the `help`),
 * and the confirm off until it is right, the field focused as it opens. A name not `required` may be empty (a folder:
 * the top).
 */
export default function NameDialog({
  title,
  label,
  confirm,
  initial,
  problemOf,
  monospace,
  onDone,
  onClose,
  testId,
  help,
  required = true,
}: {
  title: string;
  label: string;
  confirm: string;
  initial: string;
  /** What is wrong with a name, in words, or `null`. */
  problemOf: (name: string) => string | null;
  monospace: boolean;
  onDone: (name: string) => void;
  onClose: () => void;
  testId: string;
  help?: string;
  required?: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial);
  const problem = problemOf(name);
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => {
        if (problem !== null) return;
        onDone(name.trim());
        onClose();
      }}
      title={title}
      confirmLabel={confirm}
      cancelLabel={t("machines.projects.cancel")}
      confirmDisabled={problem !== null}
      testId={testId}
    >
      <TextInputField
        label={label}
        value={name}
        onChange={setName}
        error={problem !== null && name !== initial}
        helperText={name !== initial ? (problem ?? help) : help}
        dir={monospace ? "ltr" : "auto"}
        monospace={monospace}
        required={required}
        // The dialog asks for this one thing: the reader types at once.
        autoFocus
        testId={`${testId}-name`}
      />
    </ConfirmDialog>
  );
}
