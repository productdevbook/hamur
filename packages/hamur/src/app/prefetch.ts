import type { DataResult } from "./data.ts"
import type { HamurError } from "./error.ts"

export interface PrefetchMode {
  hover: boolean
  visible: boolean
  tap: boolean
  render: boolean
}

/** `data-hamur-prefetch` value, a space-separated list of `hover`, `visible`, `tap` and `render`, or `none` (or `false`); an empty or unknown value means the default, `hover visible tap`. */
export function prefetchMode(value: string | null): PrefetchMode {
  const words = (value ?? "").split(/\s+/)
  const mode = {
    hover: words.includes("hover"),
    visible: words.includes("visible"),
    tap: words.includes("tap"),
    render: words.includes("render"),
  }
  if (mode.hover || mode.visible || mode.tap || mode.render) return mode
  const on = !(words.includes("none") || words.includes("false"))
  return { hover: on, visible: on, tap: on, render: false }
}

export type PrefetchOn =
  | "visibility"
  | "interaction"
  | "tap"
  | "render"
  | { visibility?: boolean; interaction?: boolean; tap?: boolean; render?: boolean }

export interface PrefetchProps {
  prefetch?: boolean
  prefetchOn?: PrefetchOn
}

/** What a `Link` prefetches on when neither it nor `app.link` names a trigger. */
const DEFAULT_PREFETCH_ON = { interaction: true, visibility: true, tap: true } as const

/** The `data-hamur-prefetch` value of a `Link`. */
export function prefetchAttribute({ prefetch, prefetchOn }: PrefetchProps): string {
  if (prefetch === false) return "none"
  const on: PrefetchOn = prefetchOn ?? DEFAULT_PREFETCH_ON
  const has = (name: "interaction" | "visibility" | "tap" | "render") =>
    on === name || (typeof on === "object" && on[name] === true)
  const words = [
    has("interaction") && "hover",
    has("visibility") && "visible",
    has("tap") && "tap",
    has("render") && "render",
  ].filter(Boolean)
  return words.length ? words.join(" ") : "none"
}

/** What `prefetch(to, options)` did. */
export type PrefetchResult =
  /** The data of the `load` files that ran for this prefetch; a layout or parent route the screen keeps is not run again and is not in it. */
  | { type: "loaded"; data: Record<string, unknown> }
  | { type: "redirect"; location: string }
  | { type: "error"; error: HamurError }
  | { type: "chunks" }
  | { type: "skipped" }

export interface PrefetchOptions {
  /** `false` loads the chunks only and runs no `load`. Default `true`. */
  data?: boolean
}

export const DATA_PREFETCH_TTL = 30_000

export interface DataCache {
  /** Starts `load` for `url` unless a fresh entry exists; resolves to that entry's result. `load` gives `keepFor` the page's `staleTime`, which the entry lives for when it is longer than `ttl`. */
  prefetch(url: string, load: (keepFor: (staleTime: number) => void) => Promise<DataResult>): Promise<DataResult>
  /** Hands out and removes a fresh entry; a navigation uses prefetched data once. */
  take(url: string): Promise<DataResult> | undefined
  /** When the fresh entry of `url` was sent, by `now`. */
  sentAt(url: string): number | undefined
  /** Whether `url` has a fresh entry that already resolved to data. */
  ready(url: string): boolean
  clear(): void
}

export function createDataCache({
  ttl = DATA_PREFETCH_TTL,
  now = Date.now,
}: { ttl?: number; now?: () => number } = {}): DataCache {
  const entries = new Map<string, { at: number; keep: { life: number }; result: Promise<DataResult> }>()
  const resolved = new WeakSet<Promise<DataResult>>()

  function fresh(url: string) {
    const entry = entries.get(url)
    if (entry && now() - entry.at < entry.keep.life) return entry
    entries.delete(url)
    return undefined
  }

  return {
    prefetch(url, load) {
      const held = fresh(url)
      if (held) return held.result
      const keep = { life: ttl }
      const entry = { at: now(), keep, result: load((staleTime) => void (keep.life = Math.max(ttl, staleTime))) }
      entries.set(url, entry)
      const drop = () => {
        if (entries.get(url) === entry) entries.delete(url)
      }
      entry.result.then((result) => (result.type === "data" ? resolved.add(entry.result) : drop()), drop)
      return entry.result
    },
    take(url) {
      const entry = fresh(url)
      entries.delete(url)
      return entry?.result
    },
    sentAt: (url) => fresh(url)?.at,
    ready(url) {
      const entry = fresh(url)
      return entry !== undefined && resolved.has(entry.result)
    },
    clear() {
      entries.clear()
    },
  }
}

/** How many payload answers a navigator holds. */
export const HELD_PAYLOADS = 100

export interface HeldPayloads {
  /** The held answer of `url`, else `fetch()`'s, held once it is `data` with every part read. */
  read(url: string, fetch: () => Promise<DataResult>): Promise<DataResult>
  has(url: string): boolean
  /** Whether the held answer of `url` already resolved to data. */
  ready(url: string): boolean
  clear(): void
}

/** Payload file answers, held for the life of the document, the least recently used going first past `max`. */
export function createHeldPayloads({ max = HELD_PAYLOADS }: { max?: number } = {}): HeldPayloads {
  const entries = new Map<string, Promise<DataResult>>()
  const resolved = new WeakSet<Promise<DataResult>>()
  return {
    read(url, fetch) {
      const found = entries.get(url)
      if (found) {
        entries.delete(url)
        entries.set(url, found)
        return found
      }
      const answer = fetch()
      entries.set(url, answer)
      const drop = () => {
        if (entries.get(url) === answer) entries.delete(url)
      }
      answer.then((result) => (result.type === "data" && !result.unread ? resolved.add(answer) : drop()), drop)
      while (entries.size > max) entries.delete(entries.keys().next().value!)
      return answer
    },
    has: (url) => entries.has(url),
    ready(url) {
      const found = entries.get(url)
      return found !== undefined && resolved.has(found)
    },
    clear() {
      entries.clear()
    },
  }
}

export const VISIBLE_PREFETCH_LIMIT = 4

/** Hover, focus, visible and render prefetches stay off under data-saver, a 2g connection or `prefers-reduced-data: reduce`; `tap` and `prefetch()` itself always run. */
export function canAutoPrefetch(connection: { saveData?: boolean; effectiveType?: string } | undefined): boolean {
  if (connection?.saveData === true || connection?.effectiveType?.includes("2g")) return false
  return typeof matchMedia !== "function" || !matchMedia("(prefers-reduced-data: reduce)").matches
}

/** `data-hamur-prefetch-delay`, in ms; a missing, negative or unreadable value is 0. */
export function prefetchDelayOf(value: string | null): number {
  const delay = Number(value ?? 0)
  return Number.isFinite(delay) && delay > 0 ? delay : 0
}

export interface PrefetchQueue<T> {
  add(item: T): void
  /** Takes `item` out of the queue when it has not started; whether it was there. */
  remove(item: T): boolean
  /** Drops the entries not yet started and returns them. */
  clear(): T[]
}

/** Runs at most `limit` at once, the last added first, each batch started when the browser is idle. */
export function createPrefetchQueue<T>(
  run: (item: T) => Promise<void>,
  { limit = VISIBLE_PREFETCH_LIMIT, idle = whenIdle }: { limit?: number; idle?: (fn: () => void) => void } = {},
): PrefetchQueue<T> {
  const queue: T[] = []
  let running = 0
  let scheduled = false

  function drain(): void {
    scheduled = false
    while (running < limit && queue.length) {
      running++
      void run(queue.pop()!)
        .catch(() => {})
        .finally(() => {
          running--
          schedule()
        })
    }
  }

  function schedule(): void {
    if (scheduled || !queue.length || running >= limit) return
    scheduled = true
    idle(drain)
  }

  return {
    add(item) {
      queue.push(item)
      schedule()
    },
    remove(item) {
      const at = queue.lastIndexOf(item)
      if (at >= 0) queue.splice(at, 1)
      return at >= 0
    },
    clear: () => queue.splice(0),
  }
}

function whenIdle(fn: () => void): void {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn())
  else setTimeout(fn, 1)
}
