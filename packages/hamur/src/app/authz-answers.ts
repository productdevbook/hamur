import type { AuthzDecisions } from "../shared/authz.ts"

type Merge = (answer: AuthzDecisions, call?: number) => void

let merge: Merge | undefined
const held: Parameters<Merge>[] = []

/** Adds the decisions of a payload: kept for `authz.ts` until it loads, as only its readers need them. */
export function keepDecisions(...answer: Parameters<Merge>): void {
  if (merge) merge(...answer)
  else held.push(answer)
}

/** Called by `authz.ts` as it loads. */
export function mergeDecisionsWith(next: Merge): void {
  merge = next
  for (const answer of held.splice(0)) next(...answer)
}
