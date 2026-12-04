import { cleanCollection } from "../clean.ts"
import { MAX_ICONS, NAME_PATTERN } from "../name.ts"
import { payloadIcon, resolveIcon } from "../render.ts"
import type { IconifyIcon } from "../types.ts"

export interface RemoteOptions {
  provider: "server" | "iconify"
  iconifyApiEndpoint: string
  fetchTimeout: number
  fetch?: typeof fetch
  /** Read inside a `try` on every access, since the accessor can throw; default `sessionStorage`. */
  storage?: () => Storage | undefined
}

/** The icons the browser asked for, by prefix and name; `null` is an icon known to be missing. */
export interface Remote {
  lookup(prefix: string, name: string): IconifyIcon | null | undefined
  /** The promise of the batch that will answer, or `undefined` when the icon is already answered. */
  request(prefix: string, name: string, baseURL: string): Promise<void> | undefined
  subscribe(listener: () => void): () => void
  version(): number
}

const KEY = "hamur:icon:"

const sessionStore = (): Storage | undefined => globalThis.sessionStorage

interface Batch {
  baseURL: string
  names: Map<string, Set<string>>
  done: Promise<void>
}

/**
 * Names asked within one microtask are one request per prefix (at most `MAX_ICONS` names each). The answers are kept in memory
 * and in `sessionStorage`, misses too, so a missing icon is not asked again; a failed request is remembered in memory only.
 */
export function createRemote(options: RemoteOptions): Remote {
  const cache = new Map<string, IconifyIcon | null>()
  const listeners = new Set<() => void>()
  let changes = 0
  let batch: Batch | undefined
  const queued = new Map<string, Promise<void>>()

  const keyOf = (prefix: string, name: string) => `${prefix}:${name}`
  const storage = options.storage ?? sessionStore
  const storageKey = (prefix: string, name: string) => `${KEY}${options.provider}:${keyOf(prefix, name)}`

  function stored(prefix: string, name: string): IconifyIcon | null | undefined {
    try {
      const text = storage()?.getItem(storageKey(prefix, name))
      if (text == null) return undefined
      if (text === "0") return null
      const collection = cleanCollection(prefix, { icons: { [name]: JSON.parse(text) } })
      const data = resolveIcon(collection, name)
      return data ? payloadIcon(data) : undefined
    } catch {
      return undefined
    }
  }

  function keep(prefix: string, name: string, icon: IconifyIcon | null, persist: boolean): void {
    cache.set(keyOf(prefix, name), icon)
    if (!persist) return
    try {
      storage()?.setItem(storageKey(prefix, name), icon === null ? "0" : JSON.stringify(icon))
    } catch {}
  }

  async function ask(prefix: string, names: string[], baseURL: string): Promise<void> {
    const origin = options.provider === "server" ? `${baseURL}_hamur/icons` : options.iconifyApiEndpoint
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.fetchTimeout)
    try {
      const response = await (options.fetch ?? fetch)(`${origin}/${prefix}.json?icons=${names.join(",")}`, {
        signal: controller.signal,
        headers: { accept: "application/json" },
      })
      if (response.status === 404) {
        for (const name of names) keep(prefix, name, null, true)
        return
      }
      if (!response.ok) throw new Error(`status ${response.status}`)
      const body: unknown = await response.json()
      if (
        typeof body !== "object" ||
        body === null ||
        typeof (body as { icons?: unknown }).icons !== "object" ||
        (body as { icons?: unknown }).icons === null
      )
        throw new Error("not an icon set")
      const collection = cleanCollection(prefix, body as Record<string, unknown>)
      for (const name of names) {
        const data = resolveIcon(collection, name)
        keep(prefix, name, data ? payloadIcon(data) : null, true)
      }
    } catch {
      for (const name of names) keep(prefix, name, null, false)
    } finally {
      clearTimeout(timer)
    }
  }

  async function flush(current: Batch): Promise<void> {
    batch = undefined
    const requests: Promise<void>[] = []
    for (const [prefix, set] of current.names) {
      const rest: string[] = []
      for (const name of set) {
        const found = stored(prefix, name)
        if (found === undefined) rest.push(name)
        else cache.set(keyOf(prefix, name), found)
      }
      for (let at = 0; at < rest.length; at += MAX_ICONS)
        requests.push(ask(prefix, rest.slice(at, at + MAX_ICONS), current.baseURL))
    }
    await Promise.all(requests)
    for (const [prefix, set] of current.names) for (const name of set) queued.delete(keyOf(prefix, name))
    changes++
    for (const listener of [...listeners]) listener()
  }

  return {
    lookup: (prefix, name) => cache.get(keyOf(prefix, name)),
    request(prefix, name, baseURL) {
      const key = keyOf(prefix, name)
      if (cache.has(key) || !NAME_PATTERN.test(prefix) || !NAME_PATTERN.test(name)) return undefined
      const waiting = queued.get(key)
      if (waiting) return waiting
      if (!batch) {
        const created: Batch = { baseURL, names: new Map(), done: undefined as unknown as Promise<void> }
        created.done = new Promise<void>((resolve) => queueMicrotask(() => void flush(created).then(resolve, resolve)))
        batch = created
      }
      const set = batch.names.get(prefix) ?? new Set<string>()
      set.add(name)
      batch.names.set(prefix, set)
      queued.set(key, batch.done)
      return batch.done
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    version: () => changes,
  }
}
