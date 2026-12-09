import { useTranslation } from "react-i18next";

import { asAppLanguage } from "../../i18n";
import { APP_PAGES_FOLDER } from "../../lib/articleFrontmatter";
import ArticleBody from "../blog/ArticleBody";
import ScreenHeader from "../shared/ScreenHeader";
import type { LegalPageId } from "./legalPages";

/**
 * **A legal page** — `/privacy` and `/cookies` (`legalPages.ts`): the page's
 * name as its one `h1` (`pages.<page>`, the same words as its route's title
 * and its links), then its MDX document (`articles/app-pages/<page>.mdx`),
 * drawn as a Blog article's body is (`ArticleBody`: the same components, so a
 * link to `/cookies` is a router link; an English fallback pinned left to
 * right). Loaded with its route (`routes.tsx`, whose `lazy` gives it its
 * `page`), so none of it is in the entry chunk.
 */
export default function LegalMain({ page }: { page: LegalPageId }) {
  const { t, i18n } = useTranslation();
  return (
    <div data-testid={`legal-page-${page}`}>
      <ScreenHeader title={t(`pages.${page}`)} />
      <ArticleBody path={`${APP_PAGES_FOLDER}/${page}`} language={asAppLanguage(i18n.language)} />
    </div>
  );
}
