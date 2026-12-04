import type { DecisionRow } from "../server/authz.ts"

/** The tab keeps the checks the dev server keeps. */
export const KEPT_DECISIONS = 200

/** `incoming` (oldest first, as a push sends them) in front of `list` (newest first), the checks the tab already holds left out, cut to `KEPT_DECISIONS`. */
export function mergeDecisions(list: readonly DecisionRow[], incoming: readonly DecisionRow[]): DecisionRow[] {
  const known = new Set(list.map((row) => row.seq))
  const fresh = incoming.filter((row) => !known.has(row.seq)).reverse()
  return [...fresh, ...list].slice(0, KEPT_DECISIONS)
}

export const uidText = (uid: { type: string; id: string }): string => `${uid.type}::${JSON.stringify(uid.id)}`

/** The explain form's context box as the request's `context`: empty is none, anything else must be a JSON object. */
export function contextValue(text: string): Record<string, unknown> | undefined {
  const trimmed = text.trim()
  if (trimmed === "") return undefined
  let value: unknown
  try {
    value = JSON.parse(trimmed)
  } catch (error) {
    throw new Error(`The context must be JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error("The context must be a JSON object")
  return value as Record<string, unknown>
}
