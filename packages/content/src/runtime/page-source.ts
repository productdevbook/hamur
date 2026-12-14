import type { CollectionQueryBuilder } from "./query.ts"
import type { PageEntry } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5382 } from "hamur/diagnostics/content/HAMUR_E5382"

export interface PageSource {
  /** `queryCollection`, handed over so the adapters import no `#hamur/content/*` module an app without the content module lacks. */
  query(name: string): CollectionQueryBuilder<PageEntry>
  /** The type of each collection of `content.config.ts`. */
  types: Record<string, "page" | "data">
  /** `app.baseURL` when `content.raw` is on: the pages then have a Markdown copy at `<path>.md`. */
  rawBase?: string
}

let current: PageSource | undefined

export function setPageSource(source: PageSource): void {
  current = source
}

export function pageSource(): PageSource {
  if (!current) throw new DiagnosticError(HAMUR_E5382, {})
  return current
}
