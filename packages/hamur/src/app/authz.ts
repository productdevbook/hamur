import {
  decisionOf,
  formatUid,
  type ActionName,
  type AuthzDecisions,
  type EntityRef,
  type ResourceOf,
} from "../shared/authz.ts"
import { mergeDecisionsWith } from "./authz-answers.ts"
import { logClient } from "./client-log.ts"
import { peekServerSide } from "./server-side.ts"

/** Who the request acts as after a call that may have changed it, percent-encoded; empty when no one is signed in. */
export const PRINCIPAL_HEADER = "x-hamur-principal"

let store: AuthzDecisions | undefined
/** The call each decision of the store came with, so a slower answer does not bring an older one back. */
let writtenBy = new Map<string, number>()
let calls = 0
let changedAt = 0
const warned = new Set<string>()

/** The number of a call as it is sent. */
export const noteCall = (): number => ++calls

/** Whether the store is `principal`'s now; a call sent before the principal last changed does not bring an old one back. */
function actsAs(principal: string | null, call: number): boolean {
  if (store?.principal === principal) return true
  if (call <= changedAt) return false
  changedAt = calls
  store = { principal, decisions: {} }
  writtenBy = new Map()
  return true
}

/**
 * Drops the decisions of another principal than the one the answer to a non-GET call names. One that was redirected
 * lost the header of the answer that may have logged out, so every decision goes.
 */
export function notePrincipal(response: Response, call: number): void {
  if (response.type === "cors") return
  const named = response.headers.get(PRINCIPAL_HEADER)
  if (named === null && !response.redirected && response.type !== "opaqueredirect") return
  // The decisions in the answer itself may be older than its header.
  if (actsAs(named ? decodeURIComponent(named) : null, call) && call > changedAt) changedAt = calls
}

/** Adds the decisions of an answer or a payload. */
export function mergeDecisions(answer: AuthzDecisions, call = noteCall()): void {
  if (!actsAs(answer.principal, call)) return
  for (const [uid, actions] of Object.entries(answer.decisions))
    for (const [action, decision] of Object.entries(actions)) {
      const key = `${action} ${uid}`
      if ((writtenBy.get(key) ?? 0) > call) continue
      writtenBy.set(key, call)
      ;(store!.decisions[uid] ??= {})[action] = decision
    }
}

mergeDecisionsWith(mergeDecisions)

/** The server's decision, for showing and hiding; `false` when it sent none. */
export function can<A extends ActionName>(action: A, resource: EntityRef<ResourceOf<A>>): boolean {
  const uid = formatUid(resource)
  const rendered = peekServerSide()?.decision(action, uid)
  if (rendered !== undefined) return rendered
  const decision = decisionOf(store, action, uid)
  // `import.meta.dev` is not set in the dev browser bundle.
  if (decision === undefined && !import.meta.server && import.meta.deprecations !== false) {
    const call = `can(${JSON.stringify(action)}, ${uid})`
    if (!warned.has(call)) {
      warned.add(call)
      logClient(
        "warn",
        `[hamur] ${call} has no decision from the server; call exposeDecisions(event, [${JSON.stringify(action)}], …) in the handler that loads it`,
      )
    }
  }
  return decision === 1
}
