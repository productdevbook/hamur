/// <reference path="../env.d.ts" />
import { session as configured } from "#hamur/auth/options"
import {
  createError,
  isSocketEvent,
  useSession,
  type Session,
  type SessionOptions,
  type HamurEvent,
} from "hamur/server"
import { readSecret, DiagnosticError } from "hamur/server/internal"
import type { User, UserSessionData } from "../index.ts"
import { serverHooks } from "./hooks.ts"
import { isTokenRequest } from "./token-requests.ts"

type Data = UserSessionData & Record<string, unknown>

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

function sessionOf(event: HamurEvent): Promise<Session<Data>> {
  const { password: given, ...options } = configured
  const secret = given === undefined ? undefined : readSecret(given, "auth.session.password")
  return useSession<Data>(event, {
    ...options,
    ...(secret === undefined ? {} : { password: secret }),
  } satisfies SessionOptions)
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

const visible = (data: Record<string, unknown>): Data =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Data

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

/** Writes `next(data)` as the whole data: a new id when `user` changed, removal included (every login, logout and privilege change), else the same id. */
function write(
  session: Session<Data>,
  next: (data: Record<string, unknown>) => Record<string, unknown>,
): Promise<UserSessionData> {
  return serial(session, async () => {
    const before = session.data as Record<string, unknown>
    const after = next(before)
    if (!same(before.user, after.user)) {
      await session.regenerate({ data: visible(after) })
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
  if (isTokenRequest(event))
    throw new DiagnosticError("HAMUR_E5118", "@hamur/auth: a request with an access token has no user session to write")
  if (isSocketEvent(event))
    throw new DiagnosticError(
      "HAMUR_E5119",
      "@hamur/auth: the user session is read-only in WebSocket hooks; write it in an HTTP request",
    )
}

function checkData(name: string, data: unknown): asserts data is Record<string, unknown> {
  if (!isPlain(data)) throw new DiagnosticError("HAMUR_E5110", `${name} takes an object`)
}

/** The user session of the request, with its id; without data for a request with an access token. */
export async function getUserSession(event: HamurEvent): Promise<UserSessionData & { id: string }> {
  const session = await sessionOf(event)
  return { ...visible(isTokenRequest(event) ? {} : session.data), id: session.id }
}

/** Merges `data` deeply into the session; a changed `user` gives the session a new id in the same write. */
export async function setUserSession(event: HamurEvent, data: Partial<UserSessionData>): Promise<UserSessionData> {
  checkData("setUserSession", data)
  assertWritable(event)
  const session = await sessionOf(event)
  const patch = deepMerge({}, data)
  return write(session, (before) => deepMerge(before, patch))
}

/** Writes `data` as the whole session; a changed `user` gives the session a new id in the same write. */
export async function replaceUserSession(event: HamurEvent, data: UserSessionData): Promise<UserSessionData> {
  checkData("replaceUserSession", data)
  assertWritable(event)
  const session = await sessionOf(event)
  const whole = deepMerge({}, data)
  return write(session, () => whole)
}

/** Calls the `auth:session:clear` hook, then clears the session and deletes its cookie. */
export async function clearUserSession(event: HamurEvent): Promise<void> {
  assertWritable(event)
  const session = await sessionOf(event)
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
