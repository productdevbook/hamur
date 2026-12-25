import type { Database } from "@hamur/db"
import { createError, getRequestFingerprint, type HamurEvent } from "hamur/server"
import { callerOf } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"

export interface GuestsOptions {
  server: PolarServer
  database(): Database
  /** What the hash of an address is made with, so that nobody without it can try addresses against the table. */
  key(): string
  now(): number
}

const MINUTE = 60_000
/** The checkouts that one address opens in a minute. */
const LIMIT = 10

const encoder = new TextEncoder()

async function keyed(key: string, text: string): Promise<string> {
  const hmac = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ])
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", hmac, encoder.encode(`polar guest ${text}`)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** The request from outside that calls within the server, one from another, were made for. */
function visitorOf(event: HamurEvent): HamurEvent {
  let visitor = event
  for (let caller = callerOf(event.request); caller; caller = callerOf(caller.request)) visitor = caller
  return visitor
}

/** Counts a checkout of a guest by the address it is asked from, in one row for the whole app; a 429 above the limit. */
export function createGuestLimit(options: GuestsOptions) {
  return async function limitGuest(event: HamurEvent): Promise<void> {
    // The fingerprint is of the address alone, an IPv6 one as its /64.
    await count(options, event, await getRequestFingerprint(visitorOf(event)), LIMIT)
  }
}

export function createFileLimit(options: GuestsOptions, kind: "invoice" | "download" = "invoice") {
  return (event: HamurEvent, customer: string) => count(options, event, kind + ":" + customer, 30)
}

async function count({ server, database, key, now }: GuestsOptions, event: HamurEvent, value: string, limit: number) {
  const address = await keyed(key(), value)
  const db = database()
  const time = now()
  const start = Math.floor(time / MINUTE) * MINUTE
  const minute = new Date(start)
  if (db.dialect === "mysql")
    await db.run`insert into polar_guests (server, address, minute, used) values (${server}, ${address}, ${minute}, 0) on duplicate key update address = values(address)`
  else
    await db.run`insert into polar_guests (server, address, minute, used) values (${server}, ${address}, ${minute}, 0) on conflict do nothing`
  const { changes } =
    await db.run`update polar_guests set used = used + 1 where server = ${server} and address = ${address} and minute = ${minute} and used < ${limit}`
  if (changes > 0) return
  event.response.headers.set("retry-after", String(Math.ceil((start + MINUTE - time) / 1_000)))
  throw createError({ status: 429, message: "Too Many Requests" })
}

/** Deletes the counts of the minutes before `before`. */
export async function deleteGuestCounts(db: Database, server: PolarServer, before: Date): Promise<void> {
  await db.run`delete from polar_guests where server = ${server} and minute < ${before}`
}
