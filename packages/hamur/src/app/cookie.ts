import { parseCookies, serializeCookie, type CookieOptions } from "../shared/cookie.ts"
import { cookiesChanged } from "./data.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3019 } from "../shared/diagnostics/client/HAMUR_E3019.ts"
import { HAMUR_E3020 } from "../shared/diagnostics/client/HAMUR_E3020.ts"
import { HAMUR_E3021 } from "../shared/diagnostics/client/HAMUR_E3021.ts"

/** The cookies of one app context: the request and response on the server, `document.cookie` on the client. */
export interface CookieJar {
  /** `signed`: the verified value of a signed cookie, `undefined` when it is missing or fails; on the client the one the server put in the payload. */
  get(name: string, options?: { signed?: true }): string | undefined
  /** `undefined` deletes the cookie. `signed` signs on the server; on the client it throws `signed cookies are written on the server only`. */
  set(name: string, value: string | undefined, options?: CookieOptions & { signed?: true }): void
  subscribe(name: string, listener: (value: string | undefined) => void): () => void
  /** Client only: re-reads the cookie and notifies the subscribers when it changed since they last saw it. */
  refresh?(name: string): void
  /** Server only: verifies the request's signed cookies so `get(name, { signed: true })` answers in the render. */
  prepare?(): Promise<void>
  /** Server only: signs the `set(…, { signed: true })` writes of the request; throws when signing fails. */
  flush?(): Promise<void>
  /**
   * Server only: the verified values `get(name, { signed: true })` returned, for the payload; a cookie this request wrote
   * `httpOnly` is not among them. A value read after this call is not in the payload: `onLate` is called with its name.
   */
  signedValues?(onLate?: (name: string) => void): Record<string, string>
}

export interface CookieRef<T = string, V = T | undefined> {
  get(): V
  /** `undefined` deletes the cookie. */
  set(value: T | undefined): void
  subscribe(listener: (value: V) => void): () => void
}

export interface UseCookieOptions<T = string> extends CookieOptions {
  /** The app context whose cookies to use; on the client it defaults to the page's app. */
  app?: { cookies?: CookieJar }
  /** The value when the cookie is absent; it is not written until `set`. */
  default?: () => T
  /** Default: `JSON.stringify`. The jar applies the URI encoding. */
  encode?: (value: T) => string
  /** Default: `JSON.parse`, and the raw string when it is not JSON. */
  decode?: (raw: string) => T
  /** `set` throws a `TypeError`. */
  readonly?: boolean
  /** The cookie is signed with the app key `HAMUR_KEY` on the server, and only a verified value is read. Reading it publishes its value to the page (the payload carries it), so read an `httpOnly` cookie with `getSignedCookie` on the server instead. The client reads the verified value the page came with and cannot write: `set` throws `signed cookies are written on the server only`. */
  signed?: true
}

let activeJar: CookieJar | undefined

export function setCookieJar(jar: CookieJar | undefined): void {
  activeJar = jar
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

const UNSET = Symbol("unset")

/** The options are read on every call, so an adapter may keep one object and update it between renders. */
export function useCookie<T = string>(
  name: string,
  options: UseCookieOptions<T> & { default: () => T },
): CookieRef<T, T>
export function useCookie<T = string>(name: string, options?: UseCookieOptions<T>): CookieRef<T>
export function useCookie<T = string>(name: string, options: UseCookieOptions<T> = {}): CookieRef<T> {
  const jar = options.app?.cookies ?? activeJar
  if (!jar) throw new DiagnosticError(HAMUR_E3019, { name: `useCookie("${name}")` })
  let cachedRaw: string | undefined | typeof UNSET = UNSET
  let cached: T | undefined
  const view = (raw: string | undefined): T | undefined => {
    if (raw === cachedRaw) return cached
    cached = raw === undefined ? options.default?.() : options.decode ? options.decode(raw) : (parse(raw) as T)
    cachedRaw = raw
    return cached
  }
  return {
    get: () => view(jar.get(name, options.signed ? { signed: true } : undefined)),
    set(value) {
      if (options.readonly) throw new DiagnosticError(HAMUR_E3020, { name })
      const { app: _app, default: _default, encode, decode: _decode, readonly: _readonly, ...attributes } = options
      jar.set(name, value === undefined ? undefined : encode ? encode(value) : JSON.stringify(value), attributes)
    },
    subscribe: (listener) =>
      jar.subscribe(name, (raw) => listener(view(options.signed ? jar.get(name, { signed: true }) : raw))),
  }
}

/** Re-reads `document.cookie` for `name` and notifies its `useCookie` subscribers when the value changed; on the server it does nothing. */
export function refreshCookie(name: string, options: { app?: { cookies?: CookieJar } } = {}): void {
  ;(options.app?.cookies ?? activeJar)?.refresh?.(name)
}

export interface CookieDocument {
  cookie: string
}

export interface CookieChangeSource {
  addEventListener(
    type: "change",
    listener: (event: { changed?: ArrayLike<{ name?: string }>; deleted?: ArrayLike<{ name?: string }> }) => void,
  ): void
}

/**
 * `cookieStore` is the browser's `CookieStore` (`app.cookieStore`); its `change` events call `refresh`, so another tab's write
 * reaches the subscribers. Each subscriber remembers the last value it was told, so an event for its own write notifies nobody.
 * A write that changes a cookie and `refresh` (so every `change` event) drop the client's kept read values.
 * `signed` holds the values the server verified and put in the payload; the client cannot sign, so a signed write throws.
 */
export function createDocumentCookieJar(
  doc: CookieDocument,
  cookieStore?: CookieChangeSource,
  signed: Record<string, string> = {},
): CookieJar {
  type Entry = { last: string | undefined; listener: (value: string | undefined) => void }
  const entries = new Map<string, Set<Entry>>()
  const read = (name: string): string | undefined => {
    const cookies = parseCookies(doc.cookie)
    return Object.hasOwn(cookies, name) ? cookies[name] : undefined
  }
  const tell = (name: string, value: string | undefined, onlyChanged: boolean) => {
    for (const entry of [...(entries.get(name) ?? [])]) {
      if (onlyChanged && entry.last === value) continue
      entry.last = value
      entry.listener(value)
    }
  }
  const jar: CookieJar = {
    get: (name, options) => (options?.signed ? (Object.hasOwn(signed, name) ? signed[name] : undefined) : read(name)),
    set(name, value, options) {
      if (options?.signed) throw new DiagnosticError(HAMUR_E3021, {})
      if (read(name) !== value) cookiesChanged()
      doc.cookie =
        value === undefined
          ? serializeCookie(name, "", { ...options, maxAge: 0, expires: new Date(0) })
          : serializeCookie(name, value, options)
      tell(name, value, false)
    },
    subscribe(name, listener) {
      const entry: Entry = { last: read(name), listener }
      let set = entries.get(name)
      if (!set) entries.set(name, (set = new Set()))
      set.add(entry)
      return () => {
        set.delete(entry)
        if (!set.size) entries.delete(name)
      }
    },
    refresh(name) {
      cookiesChanged()
      if (entries.has(name)) tell(name, read(name), true)
    },
  }
  cookieStore?.addEventListener("change", (event) => {
    for (const cookie of [...Array.from(event.changed ?? []), ...Array.from(event.deleted ?? [])])
      if (cookie.name !== undefined) jar.refresh!(cookie.name)
  })
  return jar
}
