/** The releases of both products (`/changelog`), as their receipts show them. */

export type ReceiptGroup =
  | 'New components'
  | 'Improvements'
  | 'Fixes'
  | 'Behavior changes'
  | 'Breaking Changes'
  | 'Features'
  | 'Bug Fixes'
  | 'Documentation'
  | 'Performance'
  | 'Refactors'

export type Mark = 'new' | 'better' | 'fixed' | 'changed'

export interface ReceiptLine {
  /** HTML. */
  html: string
  /** The pull request or the commit; the UI changelog names none and has a mark instead. */
  ref?: { label: string; url: string }
  mark?: Mark
}

export interface Receipt {
  /** `ui-0.7.0`, `server-0.3.3`: the two products have versions in common. */
  id: string
  kind: 'UI' | 'Server'
  version: string
  /** `YYYY-MM-DD`. */
  date: string
  latest: boolean
  /** HTML paragraphs. */
  summary: string[]
  groups: { title: ReceiptGroup; folded: boolean; lines: ReceiptLine[] }[]
  total: number
}
