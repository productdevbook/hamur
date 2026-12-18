/// <reference path="../env.d.ts" />
import { accessTokens } from "#hamur/auth/access-tokens"
import { createError, noStore, useSiteConfig, type FunctionMiddleware, type HamurEvent } from "hamur/server"
import {
  assertStaticRead,
  isCacheFork,
  perCaller,
  requestHeaders,
  servesTenants,
  sha256Hex,
  timingSafeEqual,
  toBase64Url,
  withIdentity,
  DiagnosticError,
} from "hamur/server/internal"
import { HAMUR_E5115 } from "../diagnostics/HAMUR_E5115.ts"
import { HAMUR_E5116 } from "../diagnostics/HAMUR_E5116.ts"
import { HAMUR_E5117 } from "../diagnostics/HAMUR_E5117.ts"
import type { AccessToken, User } from "../index.ts"
import { requireUserSession } from "./session.ts"
import { noteTokenRequest } from "./token-requests.ts"
import { HAMUR_E5110 } from "../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5130 } from "../diagnostics/HAMUR_E5130.ts"

const TOKEN = /^hamur_([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([A-Za-z0-9_-]{43})$/
const NO_ID = "00000000-0000-0000-0000-000000000000"
const NO_HASH = "0".repeat(64)
const USED_EVERY = 60_000

export interface AccessTokenOptions {
  /** What the user calls the token, such as `"deploy script"`. */
  name: string
  /** Seconds until the token stops working, a positive integer; without it the token works until it is revoked. */
  expiresIn?: number
  /** What the token may be used for, such as `["reports:read"]`; the app's policies and handlers read them. Default `[]`. */
  scopes?: string[]
}

/** What `requireAccessToken` puts on the context. */
export interface RequiredAccessToken {
  accessToken: AccessToken
  user: User
}

interface Row {
  id: string
  user_id: string
  token_hash: string
  scopes: string
  expires_at: string | null
  last_used_at: string | null
  tenant_id?: string | null
}

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))
const iso = (time: number): string => new Date(time).toISOString()
const isText = (value: unknown): value is string => typeof value === "string" && value !== ""

function configured(): NonNullable<typeof accessTokens> {
  if (!accessTokens) throw new DiagnosticError(HAMUR_E5115, {})
  return accessTokens
}

const database = async () => (await configured().loadDb()).useDatabase()

async function sessionUserId(event: HamurEvent): Promise<string> {
  const { id } = (await requireUserSession(event)).user as { id?: unknown }
  if (isText(id) || typeof id === "number") return String(id)
  throw new DiagnosticError(HAMUR_E5116, {})
}

/** A token for the session's user, returned here once; only the SHA-256 of its secret part is stored. */
export async function createAccessToken(
  event: HamurEvent,
  options: AccessTokenOptions,
): Promise<{ id: string; token: string }> {
  const { name, expiresIn, scopes = [] } = options
  if (!isText(name))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createAccessToken name",
      expected: "a non-empty string",
      shown: shown(name),
    })
  if (expiresIn !== undefined && !(Number.isSafeInteger(expiresIn) && expiresIn > 0))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createAccessToken expiresIn",
      expected: "a positive integer of seconds",
      shown: shown(expiresIn),
    })
  if (!Array.isArray(scopes) || !scopes.every(isText))
    throw new DiagnosticError(HAMUR_E5130, {
      subject: "createAccessToken scopes",
      expected: "an array of non-empty strings",
    })
  const userId = await sessionUserId(event)
  const db = await database()
  const id = crypto.randomUUID()
  const secret = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const hash = await sha256Hex(secret)
  const now = Date.now()
  const expiresAt = expiresIn === undefined ? null : iso(now + expiresIn * 1000)
  if (servesTenants())
    await db.run`insert into access_tokens (id, user_id, name, token_hash, scopes, expires_at, last_used_at, created_at, tenant_id)
      values (${id}, ${userId}, ${name}, ${hash}, ${JSON.stringify(scopes)}, ${expiresAt}, ${null}, ${iso(now)}, ${useSiteConfig(event).tenant})`
  else
    await db.run`insert into access_tokens (id, user_id, name, token_hash, scopes, expires_at, last_used_at, created_at)
      values (${id}, ${userId}, ${name}, ${hash}, ${JSON.stringify(scopes)}, ${expiresAt}, ${null}, ${iso(now)})`
  return { id, token: `hamur_${id}_${secret}` }
}

/** Deletes the token `id` of the session's user; another user's token and an unknown id are left as they are. */
export async function revokeAccessToken(event: HamurEvent, id: string): Promise<void> {
  const userId = await sessionUserId(event)
  const db = await database()
  await db.run`delete from access_tokens where id = ${id} and user_id = ${userId}`
}

function refuse(event: HamurEvent, challenge: string, message = "Unauthorized"): never {
  event.response.headers.set("www-authenticate", challenge)
  throw createError({ status: 401, message })
}

/** Every refused token takes one hash, one lookup by id and one comparison, so its time does not say why it was refused. */
async function authenticate(event: HamurEvent): Promise<RequiredAccessToken> {
  noStore(event)
  assertStaticRead(event, 'the header "authorization"')
  const bearer = /^bearer(?: +(.*))?$/i.exec(requestHeaders(event.request).get("authorization")?.trim() ?? "")
  if (!bearer) return refuse(event, "Bearer")
  const [, id = NO_ID, secret = ""] = TOKEN.exec(bearer[1] ?? "") ?? []
  const db = await database()
  const hash = await sha256Hex(secret)
  const row = await db.first<Row>`select * from access_tokens where id = ${id}`
  const now = Date.now()
  const matches = timingSafeEqual(hash, row?.token_hash ?? NO_HASH)
  const current = !row?.expires_at || new Date(row.expires_at).getTime() > now
  if (!row || !matches || !current) return refuse(event, 'Bearer error="invalid_token"')
  if (servesTenants() && (row.tenant_id ?? null) !== useSiteConfig(event).tenant)
    return refuse(event, 'Bearer error="invalid_token"', "This token is not valid for this site")
  const { default: userOf } = await configured().loadUser()
  const user = await userOf(String(row.user_id))
  if (!user) return refuse(event, 'Bearer error="invalid_token"')
  const before = now - USED_EVERY
  if (!row.last_used_at || new Date(row.last_used_at).getTime() <= before)
    await db.run`update access_tokens set last_used_at = ${iso(now)}
      where id = ${row.id} and (last_used_at is null or last_used_at <= ${iso(before)})`
  return { accessToken: { id: row.id, scopes: JSON.parse(row.scopes) as string[] }, user }
}

/**
 * The `server` part of `requireAccessToken`. `authorize` and `principal` get the event, so `event.context` holds the token too,
 * for this call alone; in a request list, whose `context` is `event.context`, `next({ context })` would leave it there.
 */
export const accessTokenGuard: NonNullable<FunctionMiddleware<{}, RequiredAccessToken>["server"]> = perCaller(
  async ({ event, context, next }) => {
    if (isCacheFork(event)) throw new DiagnosticError(HAMUR_E5117, {})
    const required = await authenticate(event)
    noteTokenRequest(event)
    return withIdentity(event, { ...required }, () =>
      next(context === event.context ? undefined : { context: required }),
    )
  },
)
