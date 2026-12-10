import { useTranslation } from "react-i18next";

/**
 * **The document's head** — the shell's (`shellPage.tsx`): the page's
 * `<title>` and its `<meta name="description">` (the route's `description`
 * key, else `app.description`). React 19 hoists both into `<head>`.
 */
export function DocumentHead({ title, descriptionKey }: { title: string; descriptionKey: string | undefined }) {
  const { t } = useTranslation();
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={t(descriptionKey ?? "app.description")} />
    </>
  );
}
