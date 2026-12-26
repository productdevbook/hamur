import { ask } from "./answer-mask.ts"
import { useEvent } from "./context.ts"
import { cookieSecrets, parseSignedCookie, signCookieValue, verifyCookieValue } from "./crypto/signed-cookie.ts"
import { inputOf, writableHeaders, type HamurEvent } from "./event.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import { parseCookies, serializeCookie, type CookieOptions } from "../shared/cookie.ts"

/** `setCookie` options: `signed` appends a MAC to the value. */
export interface SetCookieOptions extends CookieOptions {
  /** `true`: the app key `HAMUR_KEY`; a string or a list: those secrets (each at least 32 characters, the first signs, every one verifies in `getSignedCookie`). */
  signed?: true | string | string[]
}

/** Without an event, the request running now (`useEvent()`). */
export function getCookie(name: string): string | undefined
export function getCookie(event: HamurEvent, name: string): string | undefined
export function getCookie(...args: [string] | [HamurEvent, string]): string | undefined {
  const [event, name] = typeof args[0] === "string" ? [useEvent(), args[0]] : (args as [HamurEvent, string])
  assertStaticRead(event, `the cookie ${JSON.stringify(name)}`)
  const cookies = parseCookies(requestHeaders(inputOf(event)).get("cookie"))
  return Object.hasOwn(cookies, name) ? cookies[name] : undefined
}

function cookieKey(setCookie: string): string {
  const [pair = "", ...attributes] = setCookie.split(";")
  let domain = ""
  let path = "/"
  for (const attribute of attributes) {
    const index = attribute.indexOf("=")
    if (index === -1) continue
    const name = attribute.slice(0, index).trim().toLowerCase()
    const value = attribute.slice(index + 1).trim()
    if (name === "domain") domain = value.toLowerCase().replace(/^\./, "")
    else if (name === "path") path = value || "/"
  }
  return `${pair.slice(0, Math.max(pair.indexOf("="), 0)).trim()}\n${domain}\n${path}`
}

interface PendingSigned {
  key: string
  name: string
  value: string
  options: CookieOptions
  secrets: readonly string[]
}

const pendingSigned = new WeakMap<HamurEvent, PendingSigned[]>()

/** Adds a `set-cookie` header; an earlier one with the same name, `Domain` and `Path` in this response is replaced. With `signed` the MAC is added when the answer is made (`flushSignedCookies`), and a later write to the same cookie wins, as it does for any `setCookie`. */
export function setCookie(name: string, value: string, options?: SetCookieOptions): void
export function setCookie(event: HamurEvent, name: string, value: string, options?: SetCookieOptions): void
export function setCookie(
  ...args: [string, string, SetCookieOptions?] | [HamurEvent, string, string, SetCookieOptions?]
): void {
  const [event, name, value, options] =
    typeof args[0] === "string"
      ? [useEvent(), ...(args as [string, string, SetCookieOptions?])]
      : (args as [HamurEvent, string, string, SetCookieOptions?])
  if (options && "signed" in options && options.signed !== undefined) {
    const { signed, ...attributes } = options
    const secrets = cookieSecrets(signed)
    const key = cookieKey(serializeCookie(name, value, attributes))
    const pending = (pendingSigned.get(event) ?? []).filter((entry) => entry.key !== key)
    pending.push({ key, name, value, options: attributes, secrets })
    pendingSigned.set(event, pending)
    ask(event, "sessions")
    return
  }
  appendSetCookie(event, serializeCookie(name, value, options))
}

/**
 * Signs the `setCookie(…, { signed })` writes of the request that no later write to the same cookie replaced, and adds
 * their lines to `event.response`; gives the lines, for an answer whose headers are already made. When signing fails it throws
 * and adds none. The app handler awaits it before it sends the answer, so a signed write needs no `await`.
 */
export async function flushSignedCookies(event: HamurEvent): Promise<Array<readonly ["set-cookie", string]>> {
  const pending = pendingSigned.get(event)
  if (!pending) return []
  pendingSigned.delete(event)
  const lines = await Promise.all(
    pending.map(
      async (entry) =>
        [
          "set-cookie",
          serializeCookie(entry.name, await signCookieValue(entry.name, entry.value, entry.secrets), entry.options),
        ] as const,
    ),
  )
  for (const [, line] of lines) replaceSetCookie(writableHeaders(event), line)
  return lines
}

/** Whether a signed cookie waits for `flushSignedCookies`. */
export const hasSignedCookies = (event: HamurEvent): boolean => pendingSigned.has(event)

/** The value of a cookie written with `setCookie(…, { signed })`, or `undefined` when it is missing, has no MAC, or its MAC fails under every secret (the cookie name is in the MAC, so a value copied from another cookie fails). `secret` is `true` or omitted for the app key. */
export async function getSignedCookie(
  event: HamurEvent,
  name: string,
  secret?: true | string | string[],
): Promise<string | undefined> {
  const given = secret === undefined || secret === true ? undefined : cookieSecrets(secret)
  const signed = getCookie(event, name)
  if (signed === undefined || !parseSignedCookie(signed)) return undefined
  return verifyCookieValue(name, signed, given ?? cookieSecrets(true))
}

/** Adds a serialized `set-cookie` line; an earlier one with the same name, `Domain` and `Path` in this response is replaced. */
export function appendSetCookie(event: HamurEvent, line: string): void {
  const pending = pendingSigned.get(event)
  if (pending) {
    const key = cookieKey(line)
    pendingSigned.set(
      event,
      pending.filter((entry) => entry.key !== key),
    )
  }
  replaceSetCookie(writableHeaders(event), line)
}

/** Adds `line` to `headers`, replacing an earlier `set-cookie` with the same name, `Domain` and `Path`. */
export function replaceSetCookie(headers: Headers, line: string): void {
  const key = cookieKey(line)
  const others = headers.getSetCookie().filter((existing) => cookieKey(existing) !== key)
  headers.delete("set-cookie")
  for (const existing of others) headers.append("set-cookie", existing)
  headers.append("set-cookie", line)
}

export function deleteCookie(name: string, options?: Omit<CookieOptions, "maxAge" | "expires">): void
export function deleteCookie(event: HamurEvent, name: string, options?: Omit<CookieOptions, "maxAge" | "expires">): void
export function deleteCookie(
  ...args:
    | [string, Omit<CookieOptions, "maxAge" | "expires">?]
    | [HamurEvent, string, Omit<CookieOptions, "maxAge" | "expires">?]
): void {
  const [event, name, options] =
    typeof args[0] === "string"
      ? [useEvent(), ...(args as [string, Omit<CookieOptions, "maxAge" | "expires">?])]
      : (args as [HamurEvent, string, Omit<CookieOptions, "maxAge" | "expires">?])
  setCookie(event, name, "", { ...options, maxAge: 0, expires: new Date(0) })
}

/** What the request-bound fetch reports in-process `set-cookie` lines to and reads its `cookie` from. */
export interface ForwardedCookies {
  forward(lines: string[], url: string, method: string): void
  header(): string | null
}

function expired(attributes: string[]): boolean {
  let expires: string | undefined
  for (const attribute of attributes) {
    const index = attribute.indexOf("=")
    if (index === -1) continue
    const name = attribute.slice(0, index).trim().toLowerCase()
    const value = attribute.slice(index + 1).trim()
    if (name === "max-age") return Number(value) <= 0
    if (name === "expires") expires = value
  }
  return expires !== undefined && Date.parse(expires) <= Date.now()
}

/**
 * The `cookie` header a browser that sent `cookie` sends once it got one answer's `set-cookie` `lines`; `null` when no cookie is left.
 * A name both set and deleted is kept: the deleted one is a copy under another `Domain` or `Path`.
 */
export function withSetCookies(cookie: string | null, lines: readonly string[]): string | null {
  const changes = new Map<string, string | null>()
  for (const line of lines) {
    const [pair = "", ...attributes] = line.split(";")
    const index = pair.indexOf("=")
    const name = index === -1 ? "" : pair.slice(0, index).trim()
    if (!name) continue
    if (!expired(attributes)) changes.set(name, pair.slice(index + 1).trim())
    else if (!changes.has(name)) changes.set(name, null)
  }
  if (!changes.size) return cookie
  const pairs = new Map<string, string>()
  for (const pair of (cookie ?? "").split(";")) {
    const index = pair.indexOf("=")
    const name = index === -1 ? "" : pair.slice(0, index).trim()
    if (name && !pairs.has(name)) pairs.set(name, pair.slice(index + 1).trim())
  }
  for (const [name, value] of changes) {
    if (value === null) pairs.delete(name)
    else pairs.set(name, value)
  }
  return pairs.size ? [...pairs].map(([name, value]) => `${name}=${value}`).join("; ") : null
}

/** Lines go to `event.response` while `accept` says so; `header()` is the request's `cookie` with them applied. */
export function createForwardedCookies(
  event: HamurEvent,
  accept: (url: string, method: string) => boolean = () => true,
): ForwardedCookies {
  const forwarded: string[][] = []
  return {
    forward(lines, url, method) {
      if (!accept(url, method)) return
      for (const line of lines) appendSetCookie(event, line)
      forwarded.push(lines)
    },
    header: () => forwarded.reduce(withSetCookies, requestHeaders(inputOf(event)).get("cookie")),
  }
}
