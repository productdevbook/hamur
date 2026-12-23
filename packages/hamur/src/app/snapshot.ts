import { parse } from "../shared/parse.ts"
import { stringify } from "../shared/stringify.ts"
import { logClient } from "./client-log.ts"
import { onCookieChange } from "./data.ts"
import { navigationHookTarget, type Navigation, type NavigationHookTarget } from "./navigation.ts"
import { sessionKey } from "../shared/app-id.ts"

/** What `useSnapshot` keeps for one history entry. */
export interface SnapshotOptions<T> {
  capture: () => T
  restore: (value: T) => void
}

export const SNAPSHOT_STORAGE_KEY = sessionKey("snapshot")
const LIMIT = 100
/** The longest serialized value one key keeps, in characters. */
export const SNAPSHOT_VALUE_LIMIT = 65_536

interface Registration {
  key: string
  options: SnapshotOptions<unknown>
}

const live = new Set<Registration>()
const watched = new WeakSet<NavigationHookTarget>()
let entries: Map<string, Record<string, unknown>> | undefined
let listening = false
/** The entry a pop or a reload brought back, until the next navigation: a key that registers late is still restored once. */
let pending: { historyKey: string; done: Set<string> } | undefined

function stored(): Map<string, Record<string, unknown>> {
  if (entries) return entries
  entries = new Map()
  try {
    const text = sessionStorage.getItem(SNAPSHOT_STORAGE_KEY)
    const saved = text ? parse(text) : undefined
    if (saved && typeof saved === "object")
      for (const [historyKey, values] of Object.entries(saved))
        if (values && typeof values === "object") entries.set(historyKey, values as Record<string, unknown>)
  } catch {}
  return entries
}

function capture(historyKey: string | undefined): void {
  if (!historyKey || !live.size) return
  const values: Record<string, unknown> = {}
  for (const { key, options } of live) {
    try {
      const text = stringify(options.capture(), `snapshot "${key}"`)
      if (text.length > SNAPSHOT_VALUE_LIMIT) {
        logClient(
          "warn",
          `[hamur] useSnapshot("${key}") captured ${text.length} characters, over the ${SNAPSHOT_VALUE_LIMIT} limit; it is not kept`,
        )
        continue
      }
      values[key] = parse(text)
    } catch (error) {
      logClient("error", error)
    }
  }
  const all = stored()
  all.delete(historyKey)
  all.set(historyKey, values)
  for (const oldest of all.keys()) {
    if (all.size <= LIMIT) break
    all.delete(oldest)
  }
}

function restore(historyKey: string | undefined, registrations: Registration[]): void {
  const values = historyKey ? stored().get(historyKey) : undefined
  if (!historyKey || !values) return
  if (pending?.historyKey !== historyKey) pending = { historyKey, done: new Set() }
  for (const { key, options } of registrations) {
    if (!(key in values) || pending.done.has(key)) continue
    pending.done.add(key)
    try {
      options.restore(values[key])
    } catch (error) {
      logClient("error", error)
    }
  }
}

function onPageHide(): void {
  capture(navigationHookTarget()?.currentRoute?.key)
  try {
    sessionStorage.setItem(SNAPSHOT_STORAGE_KEY, stringify(Object.fromEntries(stored()), "snapshot"))
  } catch {}
}

function watch(target: NavigationHookTarget): void {
  if (watched.has(target)) return
  watched.add(target)
  const shown = target.currentRoute?.key
  if (shown && pending?.historyKey !== shown) pending = { historyKey: shown, done: new Set() }
  target.onNavigate((navigation: Navigation) => {
    pending = undefined
    capture(navigation.from?.key)
  })
  target.onAfterNavigate((navigation: Navigation) => {
    if (navigation.type === "popstate" || navigation.type === "enter")
      restore(target.currentRoute?.key ?? navigation.to?.key, [...live])
  })
  if (!listening && typeof addEventListener === "function") {
    listening = true
    addEventListener("pagehide", onPageHide)
    onCookieChange(dropAll)
  }
}

function dropAll(): void {
  entries = new Map()
  pending = undefined
  try {
    sessionStorage.removeItem(SNAPSHOT_STORAGE_KEY)
  } catch {}
}

/**
 * Keeps `capture()` under the history entry the page leaves (before the next navigation commits, and on
 * `pagehide` in `sessionStorage`) and calls `restore(value)` when a pop or a reload brings that entry back, also for a
 * key that registers after that navigation ended and before the next one starts. `capture()` decides what is stored in
 * plain `sessionStorage`: it must not return secrets. A value over `SNAPSHOT_VALUE_LIMIT` characters is logged and not
 * kept; a cookie change drops every value. Returns the remover; on the server it does nothing.
 */
export function registerSnapshot<T>(key: string, options: SnapshotOptions<T>): () => void {
  const target = navigationHookTarget()
  if (!target) return () => {}
  watch(target)
  const registration: Registration = { key, options: options as SnapshotOptions<unknown> }
  live.add(registration)
  if (pending && pending.historyKey === target.currentRoute?.key) restore(pending.historyKey, [registration])
  return () => void live.delete(registration)
}
