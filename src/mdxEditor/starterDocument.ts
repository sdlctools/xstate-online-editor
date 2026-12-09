/**
 * What the MDX editor opens with — a short article showing what one is made
 * of: Markdown (GitHub's, tables too), a diagram, and the Blog's embeds by
 * name, with no `import`.
 */
export const STARTER_DOCUMENT = `## A draft

Type on the left: **Markdown**, and the Blog's components by name — no \`import\`.
The preview on the right is the article as the Blog will show it.

| Write | To get |
| --- | --- |
| \`## Heading\` | a section, listed in "On this page" |
| \`[a link](/blog)\` | a link inside the app |

## A diagram

\`\`\`mermaid
flowchart LR
  Write --> Preview --> Save
\`\`\`

## The latest articles

<RecentArticles count={2} />
`;
