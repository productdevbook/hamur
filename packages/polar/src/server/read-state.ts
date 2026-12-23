import { DiagnosticError } from "hamur/server/internal"
import { callPolar, PolarRefusedError, shownPath, unavailable, type PolarAccess, type PolarDeps } from "./request.ts"
import { emptyState, stateOf, type CustomerState } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** A state and when Polar gave it. */
export interface DatedState {
  state: CustomerState
  asOf: Date
}

/** The state of the customer with the external ID `id`, asked of Polar; someone Polar does not know has nothing. */
export async function readState(access: PolarAccess, id: string, deps?: PolarDeps): Promise<DatedState> {
  // A URL drops these two segments, however they are escaped, and would name another address of Polar.
  if (id === "." || id === "..")
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "the ID of a customer",
      expected: "an ID that can stand in an address",
      shown: JSON.stringify(id),
    })
  const path = `/v1/customers/external/${encodeURIComponent(id)}/state`
  const request = `GET ${shownPath(path)}`
  const answer = await callPolar(access, "GET", path, {}, deps)
  if (!answer.ok && answer.status !== 404)
    throw new PolarRefusedError(request, answer.status, answer.type, answer.detail)
  const state = answer.ok ? stateOf(answer.data) : emptyState()
  if (!state || !answer.at)
    throw unavailable(`answered ${request} without ${state ? "a date" : "a customer state"}`, {})
  return { state, asOf: answer.at }
}
