import type { CookieJar } from "../app/cookie.ts"
import { deleteCookie, flushSignedCookies, setCookie } from "../server/cookie.ts"
import { parseCookies } from "../shared/cookie.ts"
import { peekAppKey } from "../server/crypto/app-key.ts"
import { verifyCookieValue } from "../server/crypto/signed-cookie.ts"
import { inputOf, type HamurEvent } from "../server/event.ts"

type Listeners = Map<string, Set<(value: string | undefined) => void>>

function subscriber(listeners: Listeners): CookieJar["subscribe"] {
  return (name, listener) => {
    let set = listeners.get(name)
    if (!set) listeners.set(name, (set = new Set()))
    set.add(listener)
    return () => {
      set.delete(listener)
      if (!set.size) listeners.delete(name)
    }
  }
}

function notify(listeners: Listeners, name: string, value: string | undefined): void {
  for (const listener of [...(listeners.get(name) ?? [])]) listener(value)
}

/**
 * Reads the request's `cookie` header, writes `set-cookie` on the event's response; a write is read back in the same request.
 * A signed cookie is read from the values `prepare` verified; a signed write is signed by `flush`, since signing is asynchronous.
 */
export function createServerCookieJar(event: HamurEvent): CookieJar {
  const listeners: Listeners = new Map()
  let written: Map<string, { value: string | undefined; signed: boolean; httpOnly: boolean }> | undefined
  let verified: Map<string, string> | undefined
  let served: Map<string, string> | undefined
  let late: ((name: string) => void) | undefined
  let request: Record<string, string> | undefined
  const requestCookies = () => (request ??= parseCookies(inputOf(event).headers.get("cookie")))
  return {
    get(name, options) {
      const own = written?.get(name)
      if (options?.signed) {
        const value = own ? (own.signed ? own.value : undefined) : verified?.get(name)
        if (value !== undefined && !own?.httpOnly && !served?.has(name)) {
          if (late) late(name)
          else (served ??= new Map()).set(name, value)
        }
        return value
      }
      if (own) return own.value
      const cookies = requestCookies()
      return Object.hasOwn(cookies, name) ? cookies[name] : undefined
    },
    set(name, value, options) {
      const { signed, ...attributes } = options ?? {}
      if (value === undefined) deleteCookie(event, name, attributes)
      else setCookie(event, name, value, signed ? { ...attributes, signed: true } : attributes)
      ;(written ??= new Map()).set(name, { value, signed: signed === true, httpOnly: attributes.httpOnly === true })
      served?.delete(name)
      notify(listeners, name, value)
    },
    subscribe: subscriber(listeners),
    async prepare() {
      const secrets = peekAppKey()
      if (!secrets) return
      await Promise.all(
        Object.entries(requestCookies()).map(async ([name, raw]) => {
          const value = await verifyCookieValue(name, raw, secrets)
          if (value !== undefined) (verified ??= new Map()).set(name, value)
        }),
      )
    },
    async flush() {
      await flushSignedCookies(event)
    },
    signedValues(onLate) {
      late = onLate ?? (() => {})
      return served ? Object.fromEntries(served) : {}
    },
  }
}
