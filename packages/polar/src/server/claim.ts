import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { HamurEvent } from "hamur/server"
import { customerPath } from "./read-state.ts"
import { isAbout, isMissing, refused, unavailable } from "./request.ts"
import { noteFailure, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

export interface ClaimOptions {
  /** The address the app has proved to be the visitor's, such as by a link it sent there: whoever claims an address gets what it bought. */
  verifiedEmail: string
}

/**
 * `none`: nobody bought with the address. `taken`: whoever did has another account of the app, or this account has purchases of its own,
 * which Polar does not merge.
 */
export type ClaimResult = "claimed" | "none" | "taken"

const PATH = "/v1/customers/"

/** Polar holds two addresses for one that differ only in the case of these letters. */
const folded = (email: string): string => email.replace(/[A-Z]/g, (letter) => letter.toLowerCase())

/** Gives a customer of Polar without an account the ID of the visitor. */
export function createClaim(shop: Shop) {
  const { call } = shop

  /** The customers of Polar with exactly this address, whom Polar looks for more loosely. */
  async function customersWith(email: string): Promise<Array<{ id: string; externalId: string | null }>> {
    const answer = await call("GET", PATH, { query: { email, limit: 100 } })
    if (!answer.ok) throw refused("GET", PATH, answer)
    const items: unknown = isObject(answer.data) ? answer.data.items : undefined
    if (!Array.isArray(items)) throw unavailable(`answered GET ${PATH} without a list`, {})
    return items.flatMap((item: unknown) => {
      if (!isObject(item) || typeof item.id !== "string")
        throw unavailable(`answered GET ${PATH} with what is no customer`, {})
      if (typeof item.email !== "string" || folded(item.email) !== folded(email)) return []
      return { id: item.id, externalId: typeof item.external_id === "string" ? item.external_id : null }
    })
  }

  /** Polar takes an external ID once, changes it never and gives none to two customers, so of two who claim at once a single one gets it. */
  async function give(polarId: string, id: string): Promise<ClaimResult> {
    const path = `${PATH}${encodeURIComponent(polarId)}`
    const answer = await call("PATCH", path, { body: { external_id: id } })
    if (answer.ok) return "claimed"
    if (isAbout(answer, "external_id")) return "taken"
    if (isMissing(answer)) return "none"
    throw refused("PATCH", path, answer)
  }

  return async function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult> {
    const email: unknown = (options as ClaimOptions | undefined)?.verifiedEmail
    if (typeof email !== "string" || email === "")
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "claimPurchases: verifiedEmail",
        expected: "the address the app has proved",
        shown: email === "" ? "an empty string" : email === null ? "null" : typeof email,
      })
    const { id } = await shop.buyer(event)
    // Before Polar has it for good, since the customer could never be asked about.
    customerPath(id)
    const found = await customersWith(email)
    if (!found.length) return "none"
    if (!found.some(({ externalId }) => externalId === id)) {
      const free = found.find(({ externalId }) => externalId === null)
      if (!free) return "taken"
      const given = await give(free.id, id)
      if (given !== "claimed") return given
    }
    try {
      await shop.refresh(id)
    } catch (error) {
      noteFailure(event, error)
    }
    await shop.readAgain(id)
    clearMemo(event)
    return "claimed"
  }
}
