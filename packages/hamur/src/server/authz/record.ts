import type { EntityRef } from "../../shared/authz.ts"
import type { HamurEvent } from "../event.ts"
import { getRequestId } from "../telemetry/request-id.ts"
import type { AuthzExplanation, CheckRequest, Decision } from "./authorize.ts"

/** One check as the devtools `authz` tab lists it. */
export interface AuthzDecisionRecord extends AuthzExplanation {
  /** Epoch ms. */
  time: number
  requestId: string
  outcome: Exclude<Decision["outcome"], "anonymous">
  action: string
  resource: EntityRef
}

let watcher: ((record: AuthzDecisionRecord) => void) | undefined
const unrecorded = new WeakSet<HamurEvent>()

/** Only the devtools door of `hamur dev` calls this; a build never sets a watcher, so a check records nothing. Returns the stop. */
export function watchDecisions(next: (record: AuthzDecisionRecord) => void): () => void {
  watcher = next
  return () => {
    if (watcher === next) watcher = undefined
  }
}

/** The checks run on `event` are not recorded: the explain form's own. */
export function leaveUnrecorded(event: HamurEvent): void {
  unrecorded.add(event)
}

/** A signed-in principal's decision; an anonymous check has no action to name and is not recorded. */
export function noteDecision(event: HamurEvent, request: CheckRequest, decided: Decision): void {
  if (!watcher || decided.outcome === "anonymous" || unrecorded.has(event)) return
  const { type, id } = request.resource as EntityRef
  watcher({
    ...decided.explanation,
    time: Date.now(),
    requestId: getRequestId(event),
    outcome: decided.outcome,
    action: request.action,
    resource: { type, id },
  })
}
