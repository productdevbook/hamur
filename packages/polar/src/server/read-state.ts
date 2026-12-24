import { DiagnosticError } from "hamur/server/internal"
import {
  callPolar,
  isMissing,
  PolarRefusedError,
  shownPath,
  unreadable,
  type PolarAccess,
  type PolarDeps,
} from "./request.ts"
import { emptyState, polarIdOf, stateOf, type DatedState } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** The address of the customer with the external ID `id` in Polar's API. */
export function customerPath(id: string): string {
  // A URL drops these two segments, however they are escaped, and would name another address of Polar.
  if (id === "." || id === "..")
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "the ID of a customer",
      expected: "an ID that can stand in an address",
      shown: JSON.stringify(id),
    })
  return `/v1/customers/external/${encodeURIComponent(id)}`
}

/** The state of the customer with the external ID `id`, asked of Polar; someone Polar does not know has nothing. */
export async function readState(access: PolarAccess, id: string, deps?: PolarDeps, seats = false): Promise<DatedState> {
  const path = `${customerPath(id)}/state`
  const request = `GET ${shownPath(path)}`
  const answer = await callPolar(access, "GET", path, {}, deps)
  if (!answer.ok && !isMissing(answer)) throw new PolarRefusedError(request, answer.status, answer.type, answer.detail)
  const state = answer.ok ? stateOf(answer.data, seats) : emptyState()
  if (!state || !answer.at) throw unreadable(`answered ${request} without ${state ? "a date" : "a customer state"}`)
  return { state, polarId: answer.ok ? polarIdOf(answer.data) : undefined, asOf: answer.at }
}
