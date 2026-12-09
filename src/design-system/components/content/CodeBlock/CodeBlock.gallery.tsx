import type { GalleryModule } from "../../../gallery/types";
import CodeBlock from "./CodeBlock";

const SHORT = "yarn\nyarn dev";
const LONG = `export const routes = [{ path: "/items/:id", lazy: () => import("./views/items/ItemMain"), handle: { title: "pages.item", sidebar: "rail" } }];
// A second line, shorter.`;

const gallery: GalleryModule = {
  section: "content",
  title: "CodeBlock",
  demos: [
    { name: "A few lines", render: () => <CodeBlock label="Code" testId="gallery-code">{SHORT}</CodeBlock> },
    { name: "With its language and a caption", render: () => <CodeBlock label="Code: bash" language="bash" caption="Install, then start the dev server." testId="gallery-code-caption">{SHORT}</CodeBlock> },
    { name: "A long line scrolls sideways — a named region, Tab reaches it", render: () => <CodeBlock label="Code: ts" language="ts" testId="gallery-code-long">{LONG}</CodeBlock> },
    { name: "Wrapped: long lines wrap, nothing scrolls", render: () => <CodeBlock wrap language="ts" testId="gallery-code-wrap">{LONG}</CodeBlock> },
    { name: "Under a Hebrew caption the code stays left to right", render: () => <CodeBlock label="קוד" language="bash" caption="מריצים את הבדיקות מתיקיית השורש." testId="gallery-code-he">{"yarn test:run"}</CodeBlock> },
  ],
};

export default gallery;
