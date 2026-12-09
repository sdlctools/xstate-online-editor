import { RouterProvider } from "react-router";
import { useTranslation } from "react-i18next";

import { asAppLanguage } from "./i18n";
import { routerFor } from "./appRouter";

/** The app: the router for the reader's language (`appRouter.ts`). */
function App() {
  const { i18n } = useTranslation();
  const language = asAppLanguage(i18n.language);
  // Keyed on the language: the screens remount under the new router, as the
  // language switch warns a reader with unsaved work.
  return <RouterProvider key={language} router={routerFor(language)} />;
}

export default App;
