import type { HamurEvent } from "hamur/server"
import type { CollectionRead } from "../types.ts"

const granted: unique symbol = Symbol("granted")

/** The right to read the published entries of `collection`: the stores take it in place of a name, so a read that asks nobody does not compile. */
export interface ReadGrant {
  readonly collection: string
  /** The one entry it opens: that of a preview link whose holder may not read the rest. */
  readonly only?: string
  readonly [granted]: true
}

/** Why a reader has no grant. */
export type ReadRefusal = "signedOut" | "refused"

/**
 * Who a read is for: the `reader` who makes the request; `anyone`, for an answer every visitor gets; the `app` itself, whatever the
 * setting, where the caller decides what its answer shows.
 */
export type ReadFor = "reader" | "anyone" | "app"

/** What decides who reads a closed collection; with `signIn` it throws the 401 of a reader who is signed out. */
export type ClosedRead = (
  event: HamurEvent | undefined,
  collection: string,
  read: unknown,
  signIn: boolean,
) => Promise<ReadGrant | ReadRefusal>

export const READS: readonly CollectionRead[] = ["everyone", "signedIn", "policy"]

/** Whether every visitor reads the collection; a value this version does not know closes it. */
export const isOpen = ({ read }: { read?: unknown }): boolean => read === undefined || read === "everyone"

/** A grant without a question: for `grantFor`, what decides a closed read, and a read of the app itself, which shows nobody the entries. */
export const appGrant = (collection: string): ReadGrant => ({ collection, [granted]: true })

/** The grant of one entry, for the holder of a preview link. */
export const entryGrant = (collection: string, only: string): ReadGrant => ({ collection, only, [granted]: true })

let closedRead: ClosedRead | undefined

/** The server plugin sets it at start, so this module, which a page imports too, reaches no server code. */
export function setClosedRead(read: ClosedRead): void {
  closedRead = read
}

/** The grant of `collection`, whose setting is `meta.read`. One that everyone reads is granted at once: no session is read and no cache is left. */
export async function grantFor(
  event: HamurEvent | undefined,
  collection: string,
  meta: { read?: unknown },
  { as = "reader", signIn = false }: { as?: ReadFor; signIn?: boolean } = {},
): Promise<ReadGrant | ReadRefusal> {
  if (as === "app" || isOpen(meta)) return appGrant(collection)
  if (as === "anyone" || !closedRead) return "refused"
  return closedRead(event, collection, meta.read, signIn)
}
