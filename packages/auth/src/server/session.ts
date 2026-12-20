/// <reference path="../env.d.ts" />
import { session as configured } from "#hamur/auth/options"
import {
  createError,
  isSocketEvent,
  useSiteConfig,
  type Session,
  type SessionOptions,
  type HamurEvent,
} from "hamur/server"
import { BASE_TENANT, readSecret, servesTenants, useOwnedSession, DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5118 } from "../diagnostics/HAMUR_E5118.ts"
import { HAMUR_E5119 } from "../diagnostics/HAMUR_E5119.ts"
import type { User, UserSessionData } from "../index.ts"
import { serverHooks } from "./hooks.ts"
import { isTokenRequest } from "./token-requests.ts"
import { HAMUR_E5133 } from "../diagnostics/HAMUR_E5133.ts"

type Data = UserSessionData & Record<string, unknown>

/** The key that holds the tenant a session was written on; no reader of the session sees it. */
const TENANT = "hamur:tenant"

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

function sessionOf(event: HamurEvent): Promise<Session<Data>> {
  const { password: given, ...options } = configured
  const secret = given === undefined ? undefined : readSecret(given, "auth.session.password")
  return useOwnedSession<Data>(
    event,
    { ...options, ...(secret === undefined ? {} : { password: secret }) } satisfies SessionOptions,
    (data) => !isForeign(event, { data }),
  )
}

/** Plain objects merge by key (through `defineProperty`, so `__proto__` is a key like another); arrays and other values replace. */
function deepMerge(target: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const put = (key: string, value: unknown) =>
    Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true })
  for (const key of Object.keys(target)) put(key, target[key])
  for (const key of Object.keys(patch)) {
    const before = result[key]
    const value = patch[key]
    put(key, Object.hasOwn(result, key) && isPlain(before) && isPlain(value) ? deepMerge(before, value) : value)
  }
  return result
}

const stored = (data: Record<string, unknown>): Data =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Data

const visible = (data: Record<string, unknown>): Data => {
  const { [TENANT]: _tenant, ...rest } = stored(data)
  return rest as Data
}

/** The tenant a session written now holds, in an app with tenants. */
const tenantOf = (event: HamurEvent): string | undefined => (servesTenants() ? useSiteConfig(event).tenant : undefined)

/**
 * True for a session that was made for another site: it never counts here, and the request is a signed-out one. One without a
 * tenant is the base site's. A read leaves its cookie, which under a parent `domain` is the other site's too, and does not renew
 * it; a write replaces it.
 */
function isForeign(event: HamurEvent, session: Pick<Session<Data>, "data">): boolean {
  const tenant = tenantOf(event)
  const data = session.data as Record<string, unknown>
  return tenant !== undefined && Object.keys(data).length > 0 && (data[TENANT] ?? BASE_TENANT) !== tenant
}

const guestIds = new WeakMap<HamurEvent, string>()

/** The id of a request whose session is another site's, the same for each read. */
function guestId(event: HamurEvent): string {
  let id = guestIds.get(event)
  if (id === undefined) guestIds.set(event, (id = crypto.randomUUID()))
  return id
}

/** Structural equality as the session stores data: key order does not count, and an absent key equals one holding `undefined`. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => same(item, b[index]))
    )
  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  if (!isPlain(a) || !isPlain(b)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => same(a[key], b[key]))
}

/** One chain per session, so the helpers called together in a request each merge from the data the one before wrote. */
const chains = new WeakMap<Session<Data>, Promise<unknown>>()

function serial<R>(session: Session<Data>, task: () => Promise<R>): Promise<R> {
  const run = (chains.get(session) ?? Promise.resolve()).then(task)
  chains.set(
    session,
    run.catch(() => {}),
  )
  return run
}

/** Writes `next(data)` as the whole data, from nothing over another site's session: a new id when `user` changed, removal included (every login, logout and privilege change), else the same id. */
function write(
  event: HamurEvent,
  session: Session<Data>,
  next: (data: Record<string, unknown>) => Record<string, unknown>,
): Promise<UserSessionData> {
  const tenant = tenantOf(event)
  return serial(session, async () => {
    if (isForeign(event, session)) await session.clear()
    const before = session.data as Record<string, unknown>
    const after = tenant === undefined ? next(before) : { ...next(before), [TENANT]: tenant }
    if (!same(before.user, after.user)) {
      await session.regenerate({ data: stored(after) })
    } else {
      const dropped = Object.fromEntries(
        Object.keys(before)
          .filter((key) => !Object.hasOwn(after, key))
          .map((key) => [key, undefined]),
      )
      await session.update({ ...dropped, ...after } as Partial<Data>)
    }
    return visible(session.data)
  })
}

/** After the upgrade, socket hooks reach only the upgrade event, whose answer is gone, so a write there would reach no cookie. An access token never becomes a session. */
function assertWritable(event: HamurEvent): void {
  if (isTokenRequest(event)) throw new DiagnosticError(HAMUR_E5118, {})
  if (isSocketEvent(event)) throw new DiagnosticError(HAMUR_E5119, {})
}

function checkData(name: string, data: unknown): asserts data is Record<string, unknown> {
  if (!isPlain(data)) throw new DiagnosticError(HAMUR_E5133, { name })
}

/** The user session of the request, with its id; without data for a request with an access token or with a session of another site. */
export async function getUserSession(event: HamurEvent): Promise<UserSessionData & { id: string }> {
  const session = await sessionOf(event)
  if (isTokenRequest(event)) return { ...visible({}), id: session.id }
  if (isForeign(event, session)) return { ...visible({}), id: guestId(event) }
  return { ...visible(session.data), id: session.id }
}

/** Merges `data` deeply into the session; a changed `user` gives the session a new id in the same write. */
export async function setUserSession(event: HamurEvent, data: Partial<UserSessionData>): Promise<UserSessionData> {
  checkData("setUserSession", data)
  assertWritable(event)
  const session = await sessionOf(event)
  const patch = deepMerge({}, data)
  return write(event, session, (before) => deepMerge(before, patch))
}

/** Writes `data` as the whole session; a changed `user` gives the session a new id in the same write. */
export async function replaceUserSession(event: HamurEvent, data: UserSessionData): Promise<UserSessionData> {
  checkData("replaceUserSession", data)
  assertWritable(event)
  const session = await sessionOf(event)
  const whole = deepMerge({}, data)
  return write(event, session, () => whole)
}

/** Calls the `auth:session:clear` hook, then clears the session and deletes its cookie; nothing on a request with a session of another site. */
export async function clearUserSession(event: HamurEvent): Promise<void> {
  assertWritable(event)
  const session = await sessionOf(event)
  if (isForeign(event, session)) return
  await serverHooks()?.callHook("auth:session:clear", { ...visible(session.data), id: session.id }, event)
  await session.clear()
}

/** The user session when it has a `user`; otherwise throws 401 `Unauthorized` (or `options`). */
export async function requireUserSession(
  event: HamurEvent,
  options: { status?: number; message?: string } = {},
): Promise<UserSessionData & { user: User; id: string }> {
  const session = await getUserSession(event)
  if (session.user === undefined)
    throw createError({ status: options.status ?? 401, message: options.message ?? "Unauthorized" })
  return session as UserSessionData & { user: User; id: string }
}
