import { DiagnosticError } from "../shared/diagnostic-link.ts"
import {
  HAMUR_E2271,
  HAMUR_E2272,
  HAMUR_E2273,
  HAMUR_E2277,
  HAMUR_E2278,
  HAMUR_E2279,
  HAMUR_E2280,
  HAMUR_E2281,
  HAMUR_E2282,
  HAMUR_E2283,
  HAMUR_E2284,
  HAMUR_E2285,
  HAMUR_E2286,
  HAMUR_E2287,
} from "../shared/diagnostics/texts/server.ts"
import { deleteChunkedCookie, getChunkedCookie, setChunkedCookie } from "./chunked-cookie.ts"
import { replaceSetCookie } from "./cookie.ts"
import { serializeCookie, TOKEN, type CookieOptions } from "../shared/cookie.ts"
import { useAppKey } from "./crypto/app-key.ts"
import { toBase64Url } from "./crypto/base64url.ts"
import { aesKey, openText, sealText } from "./crypto/seal.ts"
import { ask } from "./answer-mask.ts"
import { inputOf, eventInternals, useLogger, writableHeaders, type HamurEvent } from "./event.ts"
import { keyedLock } from "./in-flight.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import { unmountedHint, useStorage } from "./storage/index.ts"

export type SessionData = Record<string, unknown>

export interface SessionOptions {
  /** At least 32 characters. A list (at most 8) rotates: the first seals, every entry opens. Default: the app key `HAMUR_KEY`. */
  password?: string | string[]
  /** Cookie name; by default `__Host-hamur-session` when the resolved cookie is `secure` with `path` `"/"` and no `domain`, else `hamur-session`. */
  name?: string
  /** Seconds from the session's creation until it reads as empty; also the cookie's `Max-Age`. */
  maxAge?: number
  cookie?: Omit<CookieOptions, "maxAge" | "expires">
  /** A storage mount (the preset gives `session` a default); the cookie then holds only the sealed id and the data lives under `<name>:<id>` with a `ttl` of what is left of `maxAge`, which is required. */
  storage?: string
  /** Seconds, a whole number of at least 1. A session not used for that long reads as empty; a read after more than half of it has passed since the last touch writes the cookie again (and the key's `ttl` with `storage`). `maxAge` still counts from creation, and whichever ends first wins. */
  idleTimeout?: number
  /** A request header name. The sealed value is read from that header and written to the same response header; no cookie is read, set or deleted. For clients that hold no cookies. */
  header?: string
}

export interface Session<
  T extends SessionData = SessionData,
  F extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly id: string
  readonly data: T
  /** Merges `patch` into `data` and writes the sealed cookie. */
  update(patch: Partial<T>): Promise<Session<T, F>>
  /** New id and lifetime, `data` and flash values kept unless `options.data` replaces the data, cookie written; tokens bound to the old id stop verifying. Call on every login and privilege change. */
  regenerate(options?: { data?: T }): Promise<Session<T, F>>
  /** Empties the session (flash values included), gives it a new id and deletes the cookie. */
  clear(): Promise<Session<T, F>>
  /** Keeps `value` under `key` apart from `data`, for a later request to `consumeFlash` once; replaces an earlier flash of the key. `undefined` cannot be stored. */
  flash<K extends keyof F & string>(key: K, value: F[K]): Promise<void>
  /** The flash value under `key`, or `undefined`; it is removed in the request's write, so the next request does not see it. A value flashed earlier in this request is returned too. */
  consumeFlash<K extends keyof F & string>(key: K): Promise<F[K] | undefined>
  /** True when the request's cookie opened with a password other than the first; `update({})` seals it again with the first. */
  readonly rotated: boolean
}

type Flash = Record<string, unknown>

interface Sealed {
  id: string
  data: SessionData
  /** Not sealed when empty, so a session without flash values keeps the shape it had. */
  flash: Flash
  createdAt: number
  touchedAt: number
}

const VERSION = "1"
const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16
const MIN_PASSWORD = 32
const MAX_PASSWORDS = 8
const MAX_COOKIE = 4096
const MAX_SEAL = 6144
const HKDF_INFO = new TextEncoder().encode("hamur-session")
const COOKIE_DEFAULTS: CookieOptions = { path: "/", httpOnly: true, secure: true, sameSite: "lax" }

const encoder = new TextEncoder()

const validPasswords = (list: readonly unknown[]): boolean =>
  list.length > 0 && Array.from(list).every((entry) => typeof entry === "string" && entry.length >= MIN_PASSWORD)

/** `1.<salt>.<iv>.<AES-GCM ciphertext and tag>`, base64url; the cookie name is the additional data. */
export async function seal(value: unknown, password: string | readonly string[], name: string): Promise<string> {
  const list = typeof password === "string" ? [password] : Array.from(password)
  if (!validPasswords(list)) throw new DiagnosticError(HAMUR_E2272, { min: MIN_PASSWORD })
  return sealText(JSON.stringify(value), list[0]!, VERSION, HKDF_INFO, encoder.encode(name))
}

/** The sealed value, or `undefined` for anything malformed, tampered with or sealed under none of the passwords or another name. */
export async function unseal(sealed: string, password: string | readonly string[], name: string): Promise<unknown> {
  return (await open(sealed, typeof password === "string" ? [password] : password, name))?.value
}

/** Tries the passwords in order; the first whose key opens the GCM tag wins, and `index` is its position. */
async function open(
  sealed: string,
  passwords: readonly string[],
  name: string,
): Promise<{ value: unknown; index: number } | undefined> {
  if (!validPasswords(passwords)) return undefined
  const opened = await openText(sealed, passwords, VERSION, HKDF_INFO, encoder.encode(name), MAX_SEAL)
  if (!opened) return undefined
  try {
    return { value: JSON.parse(opened.text), index: opened.index }
  } catch {
    return undefined
  }
}

const BYTES_VERSION = 2
const BYTES_HEADER = 1 + SALT_BYTES + IV_BYTES

/** Bytes added by `sealBytes`: the version, salt, iv and GCM tag. */
export const SEALED_OVERHEAD = BYTES_HEADER + TAG_BYTES

/** The session seal over bytes: `<2><salt><iv><AES-GCM ciphertext and tag>`, the HKDF key bound to `info` and the ciphertext to `additionalData`; sealed with the first password. */
export async function sealBytes(
  plain: Uint8Array,
  passwords: readonly string[],
  info: Uint8Array<ArrayBuffer>,
  additionalData: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const key = await aesKey(passwords[0]!, salt, info)
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, new Uint8Array(plain)),
  )
  const sealed = new Uint8Array(BYTES_HEADER + ciphertext.length)
  sealed[0] = BYTES_VERSION
  sealed.set(salt, 1)
  sealed.set(iv, 1 + SALT_BYTES)
  sealed.set(ciphertext, BYTES_HEADER)
  return sealed
}

/** The bytes `sealBytes` sealed under any of `passwords`, or `undefined` for anything malformed, tampered with or sealed under another key, `info` or `additionalData`. */
export async function openBytes(
  sealed: Uint8Array,
  passwords: readonly string[],
  info: Uint8Array<ArrayBuffer>,
  additionalData: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array | undefined> {
  if (sealed.length < SEALED_OVERHEAD || sealed[0] !== BYTES_VERSION) return undefined
  const salt = sealed.slice(1, 1 + SALT_BYTES)
  const iv = sealed.slice(1 + SALT_BYTES, BYTES_HEADER)
  const ciphertext = sealed.slice(BYTES_HEADER)
  for (const password of passwords) {
    try {
      const key = await aesKey(password, salt, info)
      return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData }, key, ciphertext))
    } catch {
      continue
    }
  }
  return undefined
}

/** A cookie sealed before `touchedAt` existed counts as touched at its creation. */
function asSealed(value: unknown): Sealed | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const { id, data, flash, createdAt, touchedAt = createdAt } = value as Partial<Sealed>
  return typeof id === "string" &&
    typeof createdAt === "number" &&
    Number.isFinite(createdAt) &&
    typeof touchedAt === "number" &&
    Number.isFinite(touchedAt) &&
    typeof data === "object" &&
    data !== null &&
    !Array.isArray(data)
    ? { id, data, flash: openFlash(flash), createdAt, touchedAt }
    : undefined
}

const fresh = (): Sealed => {
  const now = Date.now()
  let id: string | undefined
  return {
    get id() {
      return (id ??= crypto.randomUUID())
    },
    data: {},
    flash: {},
    createdAt: now,
    touchedAt: now,
  }
}

/** A flash field that is not an object reads as no flash values. */
const asFlash = (value: unknown): Flash =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Flash) : {}

const hasFlash = (flash: Flash, key: string): boolean => Object.hasOwn(flash, key)

/** Own entries only, so a key such as `__proto__` is data and `toString` is not a flash value. */
const withFlash = (flash: Flash, key: string, value: unknown): Flash =>
  Object.fromEntries([...Object.entries(flash).filter(([name]) => name !== key), [key, value]])

const withoutFlash = (flash: Flash, key: string): Flash =>
  Object.fromEntries(Object.entries(flash).filter(([name]) => name !== key))

const flashField = (flash: Flash): { flash?: Flash } => (Object.keys(flash).length > 0 ? { flash } : {})

/** A cookie holds flash values as the JSON of the serializer, so `Date`, `Map`, `Set` and `BigInt` come back as they went in. */
const sealedFlash = (flash: Flash): { flash?: unknown } =>
  Object.keys(flash).length > 0 ? { flash: JSON.parse(stringify(flash, "flash")) } : {}

function openFlash(value: unknown): Flash {
  if (value === undefined) return {}
  try {
    return asFlash(parse(JSON.stringify(value)))
  } catch {
    return {}
  }
}

function checkFlashKey(method: string, key: unknown): asserts key is string {
  if (typeof key !== "string") throw new DiagnosticError(HAMUR_E2277, { method })
}

/** A value the serializer refuses throws at the call, naming `flash.<key>`, whichever kind of session it is. What is kept is the serialized copy, so later changes to the caller's object change nothing. */
function copyFlashValue(key: string, value: unknown): unknown {
  if (value === undefined) throw new DiagnosticError(HAMUR_E2278, {})
  return (parse(stringify(Object.fromEntries([[key, value]]), "flash")) as Flash)[key]
}

const flashText = (value: unknown): string => stringify(value, "flash")

/** Seconds a session has left; `maxAge` counts from creation and `idleTimeout` from the last touch, the shorter wins. `undefined` when neither is set. At most 0 means ended. */
function secondsLeft(
  createdAt: number,
  touchedAt: number,
  maxAge: number | undefined,
  idleTimeout: number | undefined,
  now: number,
): number | undefined {
  const absolute = maxAge === undefined ? undefined : Math.ceil((createdAt + maxAge * 1000 - now) / 1000)
  const idle = idleTimeout === undefined ? undefined : Math.ceil((touchedAt + idleTimeout * 1000 - now) / 1000)
  return absolute === undefined ? idle : idle === undefined ? absolute : Math.min(absolute, idle)
}

/** More than half of `idleTimeout` since the last touch, so a request writes at most once per half interval. */
const needsTouch = (touchedAt: number, idleTimeout: number | undefined, now: number): boolean =>
  idleTimeout !== undefined && now - touchedAt > idleTimeout * 500

/** A header an answer carries: the `set-cookie` line of a cookie session, or the sealed value (empty to drop it) of a header session. */
export type SessionHeader = readonly [name: string, value: string]

function applyHeader(headers: Headers, [name, value]: SessionHeader): void {
  if (name === "set-cookie") replaceSetCookie(headers, value)
  else headers.set(name, value)
}

/** Names no header session may use. They are ambient, hop-by-hop, or the answer's own framing and caching. */
const RESERVED_HEADERS = new Set([
  "cookie",
  "set-cookie",
  "authorization",
  "proxy-authorization",
  "host",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "upgrade",
  "te",
  "trailer",
  "location",
  "vary",
  "cache-control",
])

const reservedHeader = (name: string): boolean =>
  RESERVED_HEADERS.has(name) || name.startsWith("content-") || name.startsWith("access-control-")

const headerUse = new WeakMap<HamurEvent, { read: Set<string>; sent: Set<string> }>()
const useOf = (event: HamurEvent) => {
  let use = headerUse.get(event)
  if (!use) {
    headerUse.set(event, (use = { read: new Set(), sent: new Set() }))
    ask(event, "session header use")
  }
  return use
}

/** The header sessions this request read (its answer varies on them) and the session headers its answer carries (it is personal, never cached or shared). */
export function sessionHeaderUse(event: HamurEvent): { read: string[]; sent: string[] } {
  const use = headerUse.get(event)
  return { read: use ? [...use.read] : [], sent: use ? [...use.sent] : [] }
}

/** A cache fork answers for `event`: what the fork read and sent counts for the request it answers. */
export function adoptSessionHeaderUse(event: HamurEvent, fork: HamurEvent): void {
  const use = headerUse.get(fork)
  if (!use) return
  for (const name of use.read) useOf(event).read.add(name)
  for (const name of use.sent) useOf(event).sent.add(name)
}

function sendHeader(event: HamurEvent, sent: SessionHeader): void {
  applyHeader(writableHeaders(event), sent)
  if (sent[0] !== "set-cookie") useOf(event).sent.add(sent[0])
}

/** Where a session's seal travels: the cookie `name`, or the `header` of the request and the response. `aad` binds a seal to that, so a cookie seal never opens as a header seal. */
function transport(event: HamurEvent, name: string, cookie: CookieOptions, header: string | undefined) {
  return {
    aad: header === undefined ? name : `${name}\nheader:${header}`,
    read: (): string | undefined =>
      header === undefined ? getChunkedCookie(event, name) : (requestHeaders(inputOf(event)).get(header) ?? undefined),
    put: (value: string, maxAge: number | undefined): SessionHeader =>
      header === undefined
        ? ["set-cookie", serializeCookie(name, value, maxAge === undefined ? cookie : { ...cookie, maxAge })]
        : [header, value],
    end: (): SessionHeader =>
      header === undefined
        ? ["set-cookie", serializeCookie(name, "", { ...cookie, maxAge: 0, expires: new Date(0) })]
        : [header, ""],
    send: (sent: SessionHeader) => sendHeader(event, sent),
  }
}

const warned = new Set<string>()

function merge(target: SessionData, patch: object): SessionData {
  const result: SessionData = {}
  for (const source of [target, patch]) {
    for (const key of Object.keys(source)) {
      Object.defineProperty(result, key, {
        value: (source as SessionData)[key],
        enumerable: true,
        writable: true,
        configurable: true,
      })
    }
  }
  return result
}

interface Cached {
  passwords: readonly string[]
  maxAge: number | undefined
  idleTimeout: number | undefined
  header: string | undefined
  cookie: CookieOptions
  storage: string | undefined
  session: Promise<Session<any, any>>
}

/** What the cookie of a storage session seals: no data, only the key's id. */
interface StoredCookie {
  id: string
  createdAt: number
  touchedAt: number
  store: 1
}

/** What a storage session keeps under `<name>:<id>`. */
interface StoredEntry {
  data: SessionData
  flash?: Flash
  createdAt: number
}

const STORED_ID = /^[A-Za-z0-9_-]{22}$/
const ID_BYTES = 16
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)
const isData = (value: unknown): value is SessionData =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function isStoredCookie(value: unknown): value is StoredCookie {
  if (typeof value !== "object" || value === null || Object.hasOwn(value, "data")) return false
  const { id, createdAt, touchedAt, store } = value as Partial<StoredCookie>
  return store === 1 && typeof id === "string" && STORED_ID.test(id) && finite(createdAt) && finite(touchedAt)
}

const isStoredEntry = (value: unknown): value is StoredEntry =>
  isData(value) && isData(value.data) && finite(value.createdAt)

/** What `clear`, `regenerate` and a logout leave under the old key: a bare string, a shape a stored entry (always an object) never takes. */
const TOMBSTONE = "hamur:session-ended"

/** Runs the read and the write of one store key after those before it in this process: the store has no compare-and-set, so a session ended between the two would come back. */
const entryLock = keyedLock()

const storedId = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(ID_BYTES)))

const sessions = new WeakMap<HamurEvent, Map<string, Cached>>()
const defaultNames = new WeakMap<HamurEvent, string>()
const storedIds = new WeakMap<Session<any, any>, () => string | undefined>()
const pendingWrites = new WeakMap<HamurEvent, Promise<Session<any, any>>[]>()
const writers = new WeakMap<Session<any, any>, () => Promise<SessionHeader | undefined>>()
/** Events of sockets that read their sessions again per frame; the answer that could write one is gone. */
const renewed = new WeakSet<HamurEvent>()
/** Cookie sessions the event wrote, which the request's own cookie no longer holds, each with what a frame does to it. */
const rewritten = new WeakMap<Session<any, any>, () => Promise<void>>()
/** When a frame last renewed the `ttl` of a stored session's entry, by the session's name. */
const keptAt = new WeakMap<HamurEvent, Map<string, number>>()
/** When a session of the event was last found live, by its name: a frame counts as use, and its seal is as old as the upgrade. */
const lastUse = new WeakMap<HamurEvent, Map<string, number>>()

function usedAt(event: HamurEvent, name: string, touchedAt: number): number {
  return Math.max(touchedAt, lastUse.get(event)?.get(name) ?? 0)
}

function noteUse(event: HamurEvent, name: string, at: number): void {
  let uses = lastUse.get(event)
  if (!uses) lastUse.set(event, (uses = new Map()))
  uses.set(name, at)
}

/**
 * The next `useSession` of a socket's event reads its session again, so one that was revoked or ran out since
 * the last frame is gone. A cookie session written on the event stays as written, for as long as `maxAge` and `idleTimeout` let it:
 * reading the request again would undo a logout.
 */
export async function renewSessions(event: HamurEvent): Promise<void> {
  renewed.add(event)
  const byName = sessions.get(event)
  for (const [name, cached] of byName ?? []) {
    const session = await cached.session.catch(() => undefined)
    const use = session && rewritten.get(session)
    if (use) await use()
    else byName!.delete(name)
  }
}

/** Ends the session writes of a request: a later one throws. */
export function endSessions(event: HamurEvent): void {
  eventInternals(event).sessionsEnded = true
}

/** Whether a storage session of the request waits for `flushSessions`. */
export const hasSessionWrites = (event: HamurEvent): boolean => pendingWrites.has(event)

/**
 * The storage write of each storage session of the request, awaited by the app handler before it sends the answer; a
 * write after it throws. Gives the sessions' `set-cookie` lines and header values, also added to `event.response`; when a write
 * fails it throws and none of that session is added.
 */
export async function flushSessions(event: HamurEvent): Promise<SessionHeader[]> {
  endSessions(event)
  const list = pendingWrites.get(event)
  if (!list) return []
  pendingWrites.delete(event)
  const loaded = await Promise.allSettled(list)
  const sent = (
    await Promise.all(loaded.flatMap((result) => (result.status === "fulfilled" ? [writers.get(result.value)!()] : [])))
  ).filter((line) => line !== undefined)
  for (const line of sent) sendHeader(event, line)
  return sent
}

/** `response` with what `flushSessions` gave: each `set-cookie` line replaces an earlier line of the same cookie, each header value replaces the header. */
export function withSessionHeaders(response: Response, sent: SessionHeader[]): Response {
  if (!sent.length) return response
  try {
    for (const line of sent) applyHeader(response.headers, line)
    return response
  } catch {}
  const headers = new Headers(response.headers)
  for (const line of sent) applyHeader(headers, line)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

/** The id of a session whose cookie the client holds (opened from the request or written by `update`), else `undefined`. */
export function storedSessionId(session: Session<any, any>): string | undefined {
  return storedIds.get(session)?.()
}

/** True for a session object `useSession` returned (not the promise, not a look-alike). */
export function isSession(value: unknown): value is Session<any, any> {
  return typeof value === "object" && value !== null && storedIds.has(value as Session<any, any>)
}

const cookieKey = (cookie: CookieOptions) =>
  JSON.stringify(
    Object.keys(cookie)
      .sort()
      .map((key) => [key, cookie[key as keyof CookieOptions]]),
  )

/** A session kept in a sealed cookie (PBKDF2-SHA-256 master key → HKDF-SHA-256 per salt → AES-GCM). Tampered or expired cookies read as empty. */
export function useSession<
  T extends SessionData = SessionData,
  F extends Record<string, unknown> = Record<string, unknown>,
>(event: HamurEvent, options: SessionOptions = {}): Promise<Session<T, F>> {
  return useOwnedSession<T, F>(event, options, () => true)
}

/** `useSession` whose read renews no session that `owns` refuses by its data: no new seal, and no new `ttl` in the store. */
export function useOwnedSession<
  T extends SessionData = SessionData,
  F extends Record<string, unknown> = Record<string, unknown>,
>(event: HamurEvent, options: SessionOptions, owns: (data: T) => boolean): Promise<Session<T, F>> {
  assertStaticRead(event, "the session")
  const { password, maxAge, idleTimeout, storage } = options
  const given: unknown = password === undefined ? useAppKey() : typeof password === "string" ? [password] : password
  if (!Array.isArray(given) || given.length === 0)
    throw new DiagnosticError(HAMUR_E2271, { name: "useSession", min: MIN_PASSWORD })
  if (given.length > MAX_PASSWORDS) throw new DiagnosticError(HAMUR_E2273, { name: "useSession", max: MAX_PASSWORDS })
  const list = typeof password === "string" ? (given as string[]) : Array.from(given as string[])
  if (!validPasswords(list)) throw new DiagnosticError(HAMUR_E2271, { name: "useSession", min: MIN_PASSWORD })
  if (maxAge !== undefined && !(maxAge >= 1 && Number.isFinite(maxAge))) throw new DiagnosticError(HAMUR_E2279, {})
  if (idleTimeout !== undefined && !(Number.isInteger(idleTimeout) && idleTimeout >= 1))
    throw new DiagnosticError(HAMUR_E2280, {})
  if (options.header !== undefined && !(typeof options.header === "string" && TOKEN.test(options.header)))
    throw new DiagnosticError(HAMUR_E2281, {})
  const header = options.header?.toLowerCase()
  if (header !== undefined && reservedHeader(header)) throw new DiagnosticError(HAMUR_E2282, { header })
  if (storage !== undefined) {
    if (maxAge === undefined && idleTimeout === undefined) throw new DiagnosticError(HAMUR_E2283, {})
    const hint = unmountedHint(storage)
    if (hint !== undefined)
      throw new DiagnosticError(HAMUR_E2284, {
        storage: JSON.stringify(storage),
        hint: hint ? `; ${hint}` : "",
      })
  }
  const overrides = options.cookie
  const cookie = overrides ? { ...COOKIE_DEFAULTS, ...overrides } : COOKIE_DEFAULTS
  const name =
    options.name ??
    (header === undefined && cookie.secure === true && (cookie.path ?? "/") === "/" && cookie.domain === undefined
      ? "__Host-hamur-session"
      : "hamur-session")
  if (options.name === undefined) {
    const first = defaultNames.get(event)
    if (first !== undefined && first !== name) throw new DiagnosticError(HAMUR_E2285, { cookie: first })
    defaultNames.set(event, name)
  }
  let byName = sessions.get(event)
  if (!byName) sessions.set(event, (byName = new Map()))
  const cached = byName.get(name)
  if (cached) {
    if (
      cached.passwords.length !== list.length ||
      list.some((item, index) => cached.passwords[index] !== item) ||
      cached.maxAge !== maxAge ||
      cached.idleTimeout !== idleTimeout ||
      cached.header !== header ||
      (cached.cookie !== cookie && cookieKey(cached.cookie) !== cookieKey(cookie)) ||
      cached.storage !== storage
    ) {
      throw new DiagnosticError(HAMUR_E2285, { cookie: name })
    }
    return cached.session as Promise<Session<T, F>>
  }
  if (header !== undefined) useOf(event).read.add(header)
  const session =
    storage === undefined
      ? load<T, F>(event, list, name, maxAge, idleTimeout, cookie, header, owns)
      : loadStored<T, F>(event, list, name, maxAge, idleTimeout, cookie, header, storage, owns)
  byName.set(name, { passwords: list, maxAge, idleTimeout, header, cookie, storage, session })
  if (storage !== undefined && !renewed.has(event)) {
    let writes = pendingWrites.get(event)
    if (!writes) {
      pendingWrites.set(event, (writes = []))
      ask(event, "sessions")
    }
    writes.push(session)
  }
  return session
}

async function load<T extends SessionData, F extends Flash>(
  event: HamurEvent,
  passwords: string[],
  name: string,
  maxAge: number | undefined,
  idleTimeout: number | undefined,
  cookie: CookieOptions,
  header: string | undefined,
  owns: (data: T) => boolean,
): Promise<Session<T, F>> {
  const way = header === undefined ? undefined : transport(event, name, cookie, header)
  const raw = way ? way.read() : getChunkedCookie(event, name)
  const found = raw ? await open(raw, passwords, way?.aad ?? name) : undefined
  const sealed = asSealed(found?.value)
  const opened = sealed && { ...sealed, touchedAt: usedAt(event, name, sealed.touchedAt) }
  const loadedAt = Date.now()
  const live =
    opened !== undefined &&
    !((secondsLeft(opened.createdAt, opened.touchedAt, maxAge, idleTimeout, loadedAt) ?? 1) <= 0)
  if (live) noteUse(event, name, loadedAt)
  let stored = live
  const rotated = live && found!.index > 0
  let state: Sealed = live ? opened : fresh()
  let queue: Promise<unknown> | undefined
  const serial = <R>(task: () => Promise<R>): Promise<R> => {
    const run = (queue ?? Promise.resolve()).then(task)
    queue = run.catch(() => {})
    return run
  }

  const session: Session<T, F> = {
    get id() {
      return state.id
    },
    get data() {
      return state.data as T
    },
    async update(patch) {
      if (typeof patch !== "object" || patch === null || Array.isArray(patch))
        throw new DiagnosticError(HAMUR_E2286, {})
      const copy = merge({}, patch)
      return serial(() => write({ ...state, data: merge(state.data, copy) }))
    },
    async regenerate(options) {
      const replace = options?.data
      if (replace !== undefined && (typeof replace !== "object" || replace === null || Array.isArray(replace)))
        throw new DiagnosticError(HAMUR_E2287, {})
      const copy = replace === undefined ? undefined : merge({}, replace)
      return serial(() => {
        const now = Date.now()
        return write({
          id: crypto.randomUUID(),
          data: copy ?? state.data,
          flash: state.flash,
          createdAt: now,
          touchedAt: now,
        })
      })
    },
    clear() {
      return serial(async () => drop())
    },
    async flash(key, value) {
      checkFlashKey("flash", key)
      const copy = copyFlashValue(key, value)
      await serial(() => write({ ...state, flash: withFlash(state.flash, key, copy) }))
    },
    async consumeFlash(key) {
      checkFlashKey("consumeFlash", key)
      return serial(async () => {
        if (!hasFlash(state.flash, key)) return undefined
        const value = state.flash[key]
        await write({ ...state, flash: withoutFlash(state.flash, key) })
        return value as F[typeof key]
      })
    },
    rotated,
  }

  /** A refresh (`touching`) that would go over the size limit is skipped and logged once, so a read never fails for it. */
  async function write(next: Sealed, touching = false): Promise<Session<T, F>> {
    const now = Date.now()
    const left = secondsLeft(next.createdAt, now, maxAge, idleTimeout, now)
    if (left !== undefined && left <= 0) return drop()
    const touched = { ...next, touchedAt: now }
    const { flash, ...bare } = touched
    const value = await seal({ ...bare, ...sealedFlash(flash) }, passwords, way?.aad ?? name)
    let failure: Error | undefined
    if (!way) {
      try {
        setChunkedCookie(event, name, value, left === undefined ? cookie : { ...cookie, maxAge: left })
      } catch (error) {
        if (!(error instanceof TypeError) || !error.message.includes("would need more than")) throw error
        failure = error
      }
    } else if (name.length + 1 + value.length > MAX_COOKIE)
      failure = new Error(`The session header "${header}" would be larger than ${MAX_COOKIE} bytes`)
    else way.send(way.put(value, left))
    if (failure) {
      if (!touching) throw failure
      if (!warned.has(failure.message)) {
        warned.add(failure.message)
        useLogger(event).child({ name: "hamur" }).warn(`${failure.message}; its idle refresh is skipped`)
      }
      return session
    }
    if (!touching) rewritten.set(session, use)
    state = touched
    stored = true
    return session
  }
  /** A frame counts as use of the session, unless it has run out since the last one. */
  function use(): Promise<void> {
    return serial(async () => {
      const now = Date.now()
      const ended = (secondsLeft(state.createdAt, state.touchedAt, maxAge, idleTimeout, now) ?? 1) <= 0
      if (stored && ended) {
        state = fresh()
        stored = false
      } else state = { ...state, touchedAt: now }
    })
  }
  function drop(): Session<T, F> {
    rewritten.set(session, use)
    state = fresh()
    stored = false
    if (!way) deleteChunkedCookie(event, name, cookie)
    else way.send(way.end())
    return session
  }
  storedIds.set(session, () => (stored ? state.id : undefined))
  if (live && needsTouch(opened.touchedAt, idleTimeout, loadedAt) && owns(state.data as T)) await write(state, true)
  return session
}

/**
 * The cookie (or header) seals `{ id, createdAt, touchedAt, store: 1 }`; the data is read once here and written once
 * by `flushSessions`, which also sends the seal, so a failed write sends none. A seal past `idleTimeout` reads as empty and
 * is dropped; its key ends by its `ttl`, since another seal of the same id may be live.
 */
async function loadStored<T extends SessionData, F extends Flash>(
  event: HamurEvent,
  passwords: string[],
  name: string,
  maxAge: number | undefined,
  idleTimeout: number | undefined,
  cookie: CookieOptions,
  header: string | undefined,
  mount: string,
  owns: (data: T) => boolean,
): Promise<Session<T, F>> {
  const readOnly = renewed.has(event)
  const keyOf = (id: string) => `${name}:${id}`
  const locked = <R>(id: string, work: () => Promise<R>) => entryLock(`${mount}:${keyOf(id)}`, work)
  const way = transport(event, name, cookie, header)
  const raw = way.read()
  const found = raw ? await open(raw, passwords, way.aad) : undefined
  const sealed = isStoredCookie(found?.value) ? found!.value : undefined
  const opened = sealed && { ...sealed, touchedAt: usedAt(event, name, sealed.touchedAt) }
  const loadedAt = Date.now()
  const live =
    opened !== undefined && secondsLeft(opened.createdAt, opened.touchedAt, maxAge, idleTimeout, loadedAt)! > 0
  const idled =
    opened !== undefined &&
    !live &&
    (secondsLeft(opened.createdAt, opened.touchedAt, maxAge, undefined, loadedAt) ?? 1) > 0
  const entry = live ? await useStorage(mount).getItem(keyOf(opened.id)) : undefined
  const origin = live && isStoredEntry(entry) ? opened : undefined
  const owned = origin !== undefined && owns((entry as StoredEntry).data as T)
  if (origin) noteUse(event, name, loadedAt)
  if (origin && owned && readOnly && maxAge === undefined) {
    let kept = keptAt.get(event)
    if (!kept) keptAt.set(event, (kept = new Map()))
    if (needsTouch(kept.get(name) ?? sealed!.touchedAt, idleTimeout, loadedAt)) {
      await locked(origin.id, async () => {
        const current = await useStorage(mount).getItem(keyOf(origin.id))
        if (isStoredEntry(current)) await useStorage(mount).setItem(keyOf(origin.id), current, { ttl: idleTimeout! })
      })
      kept.set(name, loadedAt)
    }
  }
  const rotated = origin !== undefined && found!.index > 0
  const fresh = (): Sealed => {
    const now = Date.now()
    return { id: storedId(), data: {}, flash: {}, createdAt: now, touchedAt: now }
  }
  let state: Sealed =
    origin !== undefined
      ? {
          id: origin.id,
          data: (entry as StoredEntry).data,
          flash: asFlash((entry as StoredEntry).flash),
          createdAt: origin.createdAt,
          touchedAt: origin.touchedAt,
        }
      : fresh()
  let stored = origin !== undefined
  let carried = origin !== undefined
  const flashBase = new Map<string, string | undefined>()
  const touch = (key: string) => {
    if (!flashBase.has(key)) flashBase.set(key, hasFlash(state.flash, key) ? flashText(state.flash[key]) : undefined)
  }
  let dirty = false
  let touched = false
  let line: SessionHeader | undefined = idled ? way.end() : undefined
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <R>(method: string, task: () => Promise<R>): Promise<R> => {
    if (readOnly || eventInternals(event).sessionsEnded)
      return Promise.reject(new Error(`session.${method} after the response started`))
    const run = queue.then(task)
    queue = run.catch(() => {})
    return run
  }

  const session: Session<T, F> = {
    get id() {
      return state.id
    },
    get data() {
      return state.data as T
    },
    async update(patch) {
      if (typeof patch !== "object" || patch === null || Array.isArray(patch))
        throw new DiagnosticError(HAMUR_E2286, {})
      const copy = merge({}, patch)
      return serial("update", () => write({ ...state, data: merge(state.data, copy) }))
    },
    async regenerate(options) {
      const replace = options?.data
      if (replace !== undefined && (typeof replace !== "object" || replace === null || Array.isArray(replace)))
        throw new DiagnosticError(HAMUR_E2287, {})
      const copy = replace === undefined ? undefined : merge({}, replace)
      return serial("regenerate", () => {
        const now = Date.now()
        return write({ id: storedId(), data: copy ?? state.data, flash: state.flash, createdAt: now, touchedAt: now })
      })
    },
    clear() {
      return serial("clear", async () => drop())
    },
    async flash(key, value) {
      checkFlashKey("flash", key)
      const copy = copyFlashValue(key, value)
      await serial("flash", () => {
        touch(key)
        return write({ ...state, flash: withFlash(state.flash, key, copy) })
      })
    },
    async consumeFlash(key) {
      checkFlashKey("consumeFlash", key)
      return serial("consumeFlash", async () => {
        if (!hasFlash(state.flash, key)) return undefined
        const value = state.flash[key]
        touch(key)
        await write({ ...state, flash: withoutFlash(state.flash, key) })
        return value as F[typeof key]
      })
    },
    rotated,
  }

  /** Seals `next` again with `touchedAt` now; false when the session has run out and was dropped. */
  async function issue(next: Sealed): Promise<boolean> {
    const now = Date.now()
    const left = secondsLeft(next.createdAt, now, maxAge, idleTimeout, now)!
    if (left <= 0) {
      drop()
      return false
    }
    const value = await seal(
      { id: next.id, createdAt: next.createdAt, touchedAt: now, store: 1 } satisfies StoredCookie,
      passwords,
      way.aad,
    )
    line = way.put(value, left)
    state = { ...next, touchedAt: now }
    stored = true
    return true
  }
  async function write(next: Sealed): Promise<Session<T, F>> {
    if (await issue(next)) dirty = true
    return session
  }
  function drop(): Session<T, F> {
    state = fresh()
    stored = false
    carried = false
    flashBase.clear()
    line = way.end()
    return session
  }
  /**
   * What the re-read entry holds, with only this request's flashes and consumes applied: a write never brings back a flash another
   * request consumed, nor drops one it set. A consume removes the key only while the entry still holds the value this request
   * loaded; a newer flash of the same key stays. A key this request flashed takes its value.
   */
  function reconciled(current: unknown): Flash {
    if (!carried || !isStoredEntry(current)) return state.flash
    const kept = Object.entries(asFlash(current.flash)).filter(([key, value]) => {
      if (!flashBase.has(key)) return true
      if (hasFlash(state.flash, key)) return false
      const base = flashBase.get(key)
      return base === undefined || flashText(value) !== base
    })
    return Object.fromEntries([
      ...kept,
      ...[...flashBase.keys()].filter((key) => hasFlash(state.flash, key)).map((key) => [key, state.flash[key]]),
    ])
  }
  /** The key's `ttl`: what is left of `maxAge`, so a refresh of the seal needs no write; without `maxAge`, `idleTimeout` from this write. */
  const keyTtl = (createdAt: number, now: number) =>
    maxAge === undefined ? idleTimeout! : Math.ceil((createdAt + maxAge * 1000 - now) / 1000)
  /**
   * One write of the new entry, then the tombstone of the old id; a request whose origin ended meanwhile writes nothing and
   * deletes the cookie. A refresh alone writes nothing, except without `maxAge` where it renews the `ttl` of the entry as the
   * re-read found it, never the data read at load.
   */
  async function persist(): Promise<SessionHeader | undefined> {
    const storage = useStorage(mount)
    const now = Date.now()
    const ttl = keyTtl(state.createdAt, now)
    const writing = stored && ttl > 0 && (dirty || (touched && maxAge === undefined))
    let current: unknown
    if (writing && origin !== undefined) {
      current = await storage.getItem(keyOf(origin.id))
      if (!isStoredEntry(current)) return way.end()
    }
    if (writing) {
      const entry = dirty
        ? ({ data: state.data, ...flashField(reconciled(current)), createdAt: state.createdAt } satisfies StoredEntry)
        : current
      if (dirty) stringify(entry, "session")
      await storage.setItem(keyOf(state.id), entry, { ttl })
    }
    const ended = origin !== undefined && (!stored || state.id !== origin.id)
    const originLeft = origin === undefined ? 0 : keyTtl(origin.createdAt, now)
    if (ended && originLeft > 0) await storage.setItem(keyOf(origin.id), TOMBSTONE, { ttl: originLeft })
    return line
  }
  storedIds.set(session, () => (stored ? state.id : undefined))
  writers.set(session, () => {
    const run = queue.then(() => {
      const writes = dirty || !stored || (touched && maxAge === undefined)
      return origin && writes ? locked(origin.id, persist) : persist()
    })
    queue = run.catch(() => {})
    return run
  })
  if (origin && owned && needsTouch(origin.touchedAt, idleTimeout, loadedAt) && (await issue(state))) touched = true
  return session
}
