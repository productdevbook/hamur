import type { RuleSegment } from "../shared/route-rules.ts"

/** Whether a request can match both patterns; unsure counts as yes. */
export function overlaps(a: RuleSegment[], b: RuleSegment[]): boolean {
  for (let at = 0; ; at++) {
    const x = a[at]
    const y = b[at]
    if (x?.kind === "rest" || y?.kind === "rest") return true
    if (!x || !y) return [x, y].every((segment) => segment === undefined || segment.kind === "optional")
    if (x.kind === "static" && y.kind === "static" && x.text !== y.text) return false
  }
}
