/**
 * **The Surfaces section's public surface** — non-interactive containers: a
 * panel and its parts, a framed preview, a picture pane, a workspace's
 * columns. A screen imports this section's components from here and nowhere
 * deeper. The reference is `docs/design/sections/surfaces.md`.
 */
export * from "./Panel";
export * from "./PanelSection";
export * from "./PreviewFrame";
export * from "./PicturePane";
export * from "./WorkspaceColumns";
