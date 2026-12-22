import { sameText } from "../router/fold.ts"
import type { RuleSegment } from "../shared/route-rules.ts"

/** Whether a request can match both patterns, their static text compared as `app.caseSensitive` says; unsure counts as yes. */
export function overlaps(a: RuleSegment[], b: RuleSegment[], caseSensitive: boolean): boolean {
  for (let at = 0; ; at++) {
    const x = a[at]
    const y = b[at]
    if (x?.kind === "rest" || y?.kind === "rest") return true
    if (!x || !y) return [x, y].every((segment) => segment === undefined || segment.kind === "optional")
    if (x.kind === "static" && y.kind === "static" && !sameText(x.text, y.text, caseSensitive)) return false
  }
}
