import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { HamurEvent } from "hamur/server"
import { claimAddress } from "./seat-claims.ts"
import { sellsSeats } from "./billing.ts"
import { hasCheckout } from "./checkouts.ts"
import { deletedAt } from "./copy.ts"
import { customerPath } from "./read-state.ts"
import { isAbout, isMissing, refused, unavailable } from "./request.ts"
import { noteFailure, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

export interface ClaimOptions {
  /** The address the app has proved to be the visitor's, such as by a link it sent there: whoever claims an address gets what it bought. */
  verifiedEmail: string
  /**
   * Asked when the customer with the address has another external ID, such as that of another app of the organization: `true` when it is no
   * account of this app, and the visitor then has that customer here.
   */
  adopt?: (externalId: string) => boolean | Promise<boolean>
}

/**
 * `none`: nobody bought with the address. `taken`: whoever did has another account of the app, or this account has purchases of its own,
 * which Polar does not merge.
 */
export type ClaimResult = "claimed" | "none" | "taken"

const PATH = "/v1/customers/"

/** Polar holds two addresses for one that differ only in the case of these letters. */
const folded = (email: string): string => email.replace(/[A-Z]/g, (letter) => letter.toLowerCase())

/** Gives the visitor a customer of Polar: one without an account their ID, and that of another app a link. */
export function createClaim(shop: Shop) {
  const { call, database, server } = shop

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

  /** Links the user `id` to the customer `externalId`, unless one of them has purchases of this app or another link. */
  async function link(
    id: string,
    externalId: string,
    polarId: string,
    email: string,
    adopt: ClaimOptions["adopt"],
  ): Promise<ClaimResult> {
    if (!adopt || (await adopt(externalId)) !== true) return "taken"
    const db = database()
    if ((await deletedAt(db, server, externalId)) || (await hasCheckout(db, server, externalId))) return "taken"
    customerPath(externalId)
    const [own, shared] = await Promise.all([shop.customerAt(id), shop.customerAt(externalId)])
    if (own || shared?.id !== polarId || !shared.email || folded(shared.email) !== folded(email)) return "taken"
    return (await shop.link(id, externalId, polarId)) ? "claimed" : "taken"
  }

  return async function claimPurchases(event: HamurEvent, options: ClaimOptions): Promise<ClaimResult> {
    const { verifiedEmail, adopt } = (options as ClaimOptions | undefined) ?? {}
    const email: unknown = verifiedEmail
    if (typeof email !== "string" || email === "")
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "claimPurchases: verifiedEmail",
        expected: "the address the app has proved",
        shown: email === "" ? "an empty string" : email === null ? "null" : typeof email,
      })
    if (adopt !== undefined && typeof adopt !== "function")
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "claimPurchases: adopt",
        expected: "a function that says whether an external ID is no account of this app",
        shown: typeof adopt,
      })
    const seats = sellsSeats(shop.names)
    const visitor = await shop.buyer(event, seats)
    const user = visitor.member?.id ?? visitor.linked?.id ?? visitor.id
    const teams = seats
      ? await claimAddress(database(), server, call, shop.now, email.toLowerCase(), user, event.log)
      : new Set<string>()
    for (const team of teams) {
      try {
        await shop.refresh(team)
      } catch (error) {
        noteFailure(event, error)
      }
    }
    if (teams.size) clearMemo(event)
    if (visitor.pays === false) return teams.size ? "claimed" : "none"
    const { id, linked } = await shop.standing(event, visitor)
    // Before Polar has it for good, since the customer could never be asked about.
    customerPath(id)
    const found = await customersWith(email)
    if (!found.length) return teams.size ? "claimed" : "none"
    let owner = id
    if (!found.some(({ externalId }) => externalId === id)) {
      if (linked !== undefined) return teams.size ? "claimed" : "taken"
      const free = found.find(({ externalId }) => externalId === null)
      if (!free) owner = found[0]!.externalId!
      const given = await (free ? give(free.id, id) : link(id, owner, found[0]!.id, email, adopt))
      if (given !== "claimed") return teams.size ? "claimed" : given
    }
    try {
      await shop.refresh(owner)
    } catch (error) {
      noteFailure(event, error)
    }
    await shop.readAgain(owner)
    clearMemo(event)
    return "claimed"
  }
}
