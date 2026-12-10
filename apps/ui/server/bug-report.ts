/** The fields of `.github/ISSUE_TEMPLATE/ui-bug.yml`, by id, with their labels. */
export const BUG_FIELDS = {
  component: 'Component',
  library: 'Library',
  browser: 'Browser',
  reproduction: 'Reproduction',
} as const

type Field = keyof typeof BUG_FIELDS
export type BugReport = Record<Field | 'title', string>

/** A visitor who is not signed in is sent to the login page with the link encoded once more; GitHub drops a longer one there. */
export const MAX_LINK = 4000
/** What GitHub takes as the title and as the text of an issue. */
export const MAX_TITLE = 256
export const MAX_TEXT = 65_536

const FORM = 'https://github.com/productdevbook/hamur/issues/new'

export interface FormattedBugReport {
  title: string
  /** The text of the issue, as the form writes it. */
  text: string
  /** Opens the form with the fields filled in. */
  link: string
  /** The fields that were too long for the link: the user pastes them into the form. */
  paste: string[]
}

export function formatBugReport(report: BugReport): FormattedBugReport {
  const fields = Object.keys(BUG_FIELDS) as Field[]
  const left = new Set<Field>()
  const link = () => {
    const filled = fields.filter((field) => !left.has(field)).map((field) => [field, report[field]])
    return `${FORM}?${new URLSearchParams([['template', 'ui-bug.yml'], ['title', report.title], ...filled])}`
  }
  const longestFirst = fields.toSorted((a, b) => report[b].length - report[a].length)
  for (const field of longestFirst) if (link().length > MAX_LINK) left.add(field)
  return {
    title: report.title,
    text: fields.map((field) => `### ${BUG_FIELDS[field]}\n\n${report[field]}`).join('\n\n'),
    link: link(),
    paste: fields.filter((field) => left.has(field)).map((field) => BUG_FIELDS[field]),
  }
}
