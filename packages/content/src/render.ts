import { renderMarkdownAst, type MdHeading, type MdRoot } from "hamur/markdown"
import type { DataFields, PageFields } from "./types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5377 } from "./diagnostics/HAMUR_E5377.ts"

export interface RenderedEntry {
  html: string
  headings: MdHeading[]
  ast: MdRoot
}

/** Plain ESM over `renderMarkdownAst`, so it runs on every preset and in the browser. */
export async function renderEntry(entry: DataFields | PageFields): Promise<RenderedEntry> {
  const page = entry as PageFields
  if (!Array.isArray(page.body)) throw new DiagnosticError(HAMUR_E5377, { collection: String(entry.collection) })
  return { html: renderMarkdownAst(page.body), headings: page.headings, ast: page.body }
}
