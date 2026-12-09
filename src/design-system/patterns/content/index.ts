/**
 * **The Content patterns' public surface** — text from outside the app,
 * drawn: Markdown (to read, and to write with a preview), Mermaid diagrams,
 * and a document's "On this page" sections. A block or a screen imports them
 * from here and nowhere deeper. The reference is
 * `docs/design/sections/patterns/content.md`.
 */
export * from "./DocumentSections";
export * from "./MarkdownField";
export * from "./MarkdownText";
export * from "./MermaidDiagram";
