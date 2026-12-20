/** The UI packages' changelog (`/changelog`), as its page shows it. */

export interface ChangelogItem {
  /** A new component's name, when the line starts with one. */
  name: string | null
  /** The id of that component's docs page. */
  page: string | null
  /** HTML. */
  html: string
}

export interface ChangelogGroup {
  title: string
  items: ChangelogItem[]
}

export interface ChangelogRelease {
  version: string
  /** `YYYY-MM-DD`. */
  date: string
  /** HTML. */
  summary: string
  groups: ChangelogGroup[]
}
