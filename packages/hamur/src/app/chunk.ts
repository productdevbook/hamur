import { logClient } from "./client-log.ts"
import type { Hooks } from "../hooks/index.ts"
import { isHamurError } from "./error.ts"
import type { AppHooks } from "./hooks.ts"
import { sessionKey } from "../shared/app-id.ts"

export const CHUNK_RETRY_DELAY = 250
/** The `sessionStorage` item of the reload stamp, `<appId>:reload`. */
export const RELOAD_KEY = sessionKey("reload")
export const RELOAD_TTL = 10_000
export const CHUNK_FAILED_MESSAGE = "A part of the app failed to load. Reload the page to try again."

export interface ChunkErrorInfo {
  error: Error
  url: string
  stage: "startup" | "navigation" | "lazy"
  reload: boolean
}

export type ChunkErrors = "reload" | "reload-immediate" | "manual"

let mode: ChunkErrors = "reload"
let owned = 0

/** Set by the client entry from `app.chunkErrors`. */
export function setChunkErrors(value: ChunkErrors): void {
  mode = value
}

export function chunkErrorsMode(): ChunkErrors {
  return mode
}

/** Whether the caller of the running `import()` is a `loadChunk`, which reports a failure itself. */
export function chunkOwned(): boolean {
  return owned > 0
}

function ownedLoad<T>(load: () => Promise<T>): Promise<T> {
  owned++
  try {
    return load()
  } finally {
    owned--
  }
}

const CHUNK_MESSAGES = [
  "Failed to fetch dynamically imported module",
  "error loading dynamically imported module",
  "Importing a module script failed",
  "Failed to load module script",
  "is not in this build's chunk graph",
  "[hamur] The chunk graph ",
]

/** An `Error` from a failed dynamic `import()` of a client chunk, by the browsers' messages, of a chunk another build's document names, or of the chunk graph's file. */
export function isChunkError(error: unknown): error is Error {
  return (
    error instanceof Error && !isHamurError(error) && CHUNK_MESSAGES.some((message) => error.message.includes(message))
  )
}

/** `hamur dev` re-evaluates edited modules through `import()`, so only a build holds what a loader resolved to. */
let holding = (import.meta as { dev?: boolean }).dev === false
let held = new WeakMap<object, unknown>()

/** Turns holding on or off and forgets every held module; for tests. */
export function holdChunks(on: boolean): void {
  holding = on
  held = new WeakMap()
}

/** What `load` resolved to through `loadChunk`, when it is held. */
export function peekChunk<T>(load: () => Promise<T>): T | undefined {
  return held.get(load) as T | undefined
}

/**
 * Calls `load` once more after `CHUNK_RETRY_DELAY` when it fails with a chunk error and `retry` is set; what it resolved
 * to is held by `load` and handed back without calling it again, unless `check` threw on it.
 */
export async function loadChunk<T>(load: () => Promise<T>, retry = true, check?: (module: T) => void): Promise<T> {
  if (held.has(load)) return held.get(load) as T
  const module = await retried(load, retry)
  check?.(module)
  if (holding) held.set(load, module)
  return module
}

async function retried<T>(load: () => Promise<T>, retry: boolean): Promise<T> {
  try {
    return await ownedLoad(load)
  } catch (error) {
    if (!retry || !isChunkError(error)) throw error
  }
  await new Promise((resolve) => setTimeout(resolve, CHUNK_RETRY_DELAY))
  return ownedLoad(load)
}

function readStamp(): { url?: unknown; at?: unknown } | undefined {
  try {
    const stamp: unknown = JSON.parse(sessionStorage.getItem(RELOAD_KEY) ?? "null")
    return stamp && typeof stamp === "object" ? stamp : undefined
  } catch {
    return undefined
  }
}

/** Whether the reload stamp names `url` (without its hash) within `ttl` of `now`. */
export function reloadedRecently(url: string, ttl = RELOAD_TTL, now = Date.now()): boolean {
  const stamp = readStamp()
  return stamp?.url === url.split("#")[0] && typeof stamp.at === "number" && now - stamp.at < ttl
}

export interface ReserveOptions {
  ttl?: number
  /** Writes the stamp whatever it holds, and goes on when it cannot be written. */
  force?: boolean
  now?: number
}

/** True when a full load of `url` may run: no stamp for it within `ttl` (or `force`), and the new stamp was written. */
export function reserveChunkReload(
  url: string,
  { ttl = RELOAD_TTL, force = false, now = Date.now() }: ReserveOptions = {},
): boolean {
  if (!force && reloadedRecently(url, ttl, now)) return false
  try {
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ url: url.split("#")[0], at: now }))
    return true
  } catch {
    return force
  }
}

export async function callChunkError(hooks: Hooks<AppHooks> | undefined, info: ChunkErrorInfo): Promise<void> {
  await hooks?.callHook("app:chunkError", info).catch((error) => logClient("error", error))
}
