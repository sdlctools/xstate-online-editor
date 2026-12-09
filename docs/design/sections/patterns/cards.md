# Cards patterns — `src/design-system/patterns/cards/`

Cards composed from the [Cards](../cards.md) and [Lists](../lists.md) sections' parts and MUI's `Card`. Import from
`patterns/cards`. Where a pattern belongs in the hierarchy: [`README.md`](../../README.md).

Gallery: `/dev/design/patterns/cards`.

## DetailCard

- **Purpose** — a record as a card, for a grid of them (`CardGrid`): a header (an avatar, the name as a heading, a
  group chip, a state chip, a line under it), an optional picture shown whole, tags, a description, its facts and
  its actions at the foot. Everything but the name is optional. The name **wraps** — nothing of a reader's title is
  cut off — and so does the line under it. The facts are a `KeyValueList` (a `dl`: each name with its icon, each
  value a chip — several for a list, coloured by `tone`).
- **Props** — `title`, `headingLevel?` (default 3), `group?` + `groupIcon?` (the chip's icon; absent, none),
  `status?: { label, tone }`, `caption?`, `avatar?` (a URL) / `avatarIcon?` (absent both, no avatar); the picture —
  `image` + `imageAlt` (required with it; `""` when the title says what it shows), or `media` (a node of the host's
  in the picture's frame), or neither — and `imageRatio?` (default `"1 / 1"`); `tags?: { id, label, icon?,
  outlined? }[]`, `description?`, `facts?: { id, icon?, label, value (one, or a list of strings), tone?, dir? }[]`,
  `factsLabel?`, `startAction?` / `endAction?` (`IconAction`s) or `footer?` (one thing across the foot; it wins),
  `testId` (the facts `-facts`, a fact's value `-facts-<id>`, a tag `-tag-<id>`, the picture `-picture`).
- **Variations** — the whole card with a long title; a reader's Hebrew words, no picture or actions; a state chip and
  a fact of several values; an address, a wide picture, a toned fact and a footer button; tags and a description.
