import type { RenderEntry, RenderTree } from "../adapter/types.ts"

/** The frontmatter, headings and table of contents of the page on screen, the deepest entry of `tree`; `undefined` when it is not a Markdown or MDX page. */
export function markdownPageOf(tree: RenderTree): RenderEntry["markdownPage"] {
  return tree.components.at(-1)?.markdownPage
}
