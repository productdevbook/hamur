import { renderMarkdownAst, type MdHeading, type MdRoot } from "hamur/markdown"
import type { ContentEntry, PageEntry } from "./types.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5377 } from "hamur/diagnostics/content/HAMUR_E5377"

export interface RenderedEntry {
  html: string
  headings: MdHeading[]
  ast: MdRoot
}

/** Plain ESM over `renderMarkdownAst`, so it runs on every preset and in the browser. */
export async function renderEntry(entry: ContentEntry): Promise<RenderedEntry> {
  if (!Array.isArray(entry.body)) throw new DiagnosticError(HAMUR_E5377, { collection: String(entry.collection) })
  const page = entry as PageEntry
  return { html: renderMarkdownAst(page.body), headings: page.headings, ast: page.body }
}
