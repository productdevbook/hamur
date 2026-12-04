import { renderMarkdownAst, type MdHeading, type MdRoot } from "hamur/markdown"
import type { ContentEntry, PageEntry } from "./types.ts"

export interface RenderedEntry {
  html: string
  headings: MdHeading[]
  ast: MdRoot
}

/** Plain ESM over `renderMarkdownAst`, so it runs on every preset and in the browser. */
export async function renderEntry(entry: ContentEntry): Promise<RenderedEntry> {
  if (!Array.isArray(entry.body))
    throw new TypeError(`renderEntry needs a page collection entry (got data collection "${String(entry.collection)}")`)
  const page = entry as PageEntry
  return { html: renderMarkdownAst(page.body), headings: page.headings, ast: page.body }
}
