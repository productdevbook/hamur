import type { ReadGrant } from "@hamur/content/db"
import type { Bind } from "./publish.ts"

/** Who reads the rows: a reader of the collections that were granted, or the app itself, whose caller shows nobody the rows. */
export type LiveFor = readonly ReadGrant[] | "app"

/** The condition on the collection, and on the id of a grant of one entry, of the rows `grants` open. */
function grantedTerm(
  grants: readonly ReadGrant[],
  column: (name: string) => string,
  bind: (value: string) => string,
): string {
  const whole = grants.filter(({ only }) => only === undefined)
  const terms = whole.length
    ? [`${column("collection")} IN (${whole.map(({ collection }) => bind(collection)).join(", ")})`]
    : []
  for (const { collection, only } of grants)
    if (only !== undefined)
      terms.push(`(${column("collection")} = ${bind(collection)} AND ${column("id")} = ${bind(only)})`)
  return terms.length ? `(${terms.join(" OR ")})` : "1 = 0"
}

/**
 * The conditions of a row of `cms_entries` that `readers` read at `now`: of a collection granted to them, published or scheduled, its dates
 * around `now`, not hidden and not in the trash. `drafts` leaves out the status and the dates, the condition `opened` gives stands in for
 * them, `hidden` lets the hidden rows through. Values are bound in the order of the text.
 */
export function liveTerms(
  readers: LiveFor,
  column: (name: string) => string,
  bind: (value: string | Date) => string,
  now: Date,
  { drafts = false, hidden = false, opened }: { drafts?: boolean; hidden?: boolean; opened?: () => string } = {},
): string[] {
  const granted = readers === "app" ? [] : [grantedTerm(readers, column, bind)]
  const given = drafts ? "" : (opened?.() ?? "")
  const published = drafts
    ? []
    : [
        `${column("status")} IN ('published', 'scheduled')`,
        `${column("published_at")} <= ${bind(now)}`,
        `(${column("unpublish_at")} IS NULL OR ${column("unpublish_at")} > ${bind(now)})`,
      ]
  return [
    ...granted,
    ...(given === "" ? published : [`(${given} OR (${published.join(" AND ")}))`]),
    ...(hidden ? [] : [`${column("hidden")} = 0`]),
    `${column("trashed_at")} IS NULL`,
  ]
}

/** The condition that the row `alias` of `cms_entries` is live at `now`, a hidden one too with `hidden`: for a write or a decision of the app, which answers no reader. */
export const live = (bind: Bind, alias: string, now: Date, { hidden = false }: { hidden?: boolean } = {}): string =>
  liveTerms("app", (name) => `${alias}.${name}`, bind, now, { hidden }).join(" AND ")
