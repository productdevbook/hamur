import type { Bind } from "./publish.ts"

/**
 * The conditions of a row of `cms_entries` a visitor reads at `now`: published or scheduled, its dates around `now`, not hidden and
 * not in the trash. `drafts` leaves out the status and the dates, `opened`, a condition whose values are bound already, stands in
 * for them, `hidden` lets the hidden rows through.
 */
export function liveTerms(
  column: (name: string) => string,
  bind: (value: Date) => string,
  now: Date,
  { drafts = false, hidden = false, opened }: { drafts?: boolean; hidden?: boolean; opened?: string } = {},
): string[] {
  const published = drafts
    ? []
    : [
        `${column("status")} IN ('published', 'scheduled')`,
        `${column("published_at")} <= ${bind(now)}`,
        `(${column("unpublish_at")} IS NULL OR ${column("unpublish_at")} > ${bind(now)})`,
      ]
  return [
    ...(opened && published.length ? [`(${opened} OR (${published.join(" AND ")}))`] : published),
    ...(hidden ? [] : [`${column("hidden")} = 0`]),
    `${column("trashed_at")} IS NULL`,
  ]
}

/** The condition that the row `alias` of `cms_entries` is live at `now`, a hidden one too with `hidden`. */
export const live = (bind: Bind, alias: string, now: Date, { hidden = false }: { hidden?: boolean } = {}): string =>
  liveTerms((name) => `${alias}.${name}`, bind, now, { hidden }).join(" AND ")
