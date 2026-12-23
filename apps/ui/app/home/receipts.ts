/** The releases of both products, as `/changelog` shows them. */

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

export interface ReceiptLine {
  /** HTML. */
  html: string
  /** The pull request or the commit; the UI changelog names none. */
  ref?: { label: string; url: string }
}

export interface Receipt {
  /** `ui-0.7.0`, `server-0.3.3`: the two products have versions in common. */
  id: string
  kind: 'UI' | 'Server'
  version: string
  /** `YYYY-MM-DD`. */
  date: string
  latest: boolean
  /** What it says above its groups, in Markdown. */
  lead: string
  /** The first paragraph, or the first change of a release without one, as HTML without links. */
  line: string
  groups: { title: ReceiptGroup; lines: ReceiptLine[] }[]
  /** The sections that are no list of changes, in Markdown. */
  notes: { title: string; text: string }[]
}
