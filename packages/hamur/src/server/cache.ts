import { answerSent, settleForks } from "./after.ts"
import {
  HAMUR_E2385,
  HAMUR_E2386,
  HAMUR_E2387,
  HAMUR_E2388,
  HAMUR_E2456,
  HAMUR_E2486,
  HAMUR_E2389,
  HAMUR_E2390,
  HAMUR_E2391,
  HAMUR_E2392,
  HAMUR_E2393,
  HAMUR_E2394,
  HAMUR_E2395,
  HAMUR_E2396,
  HAMUR_E2397,
  HAMUR_E2398,
  HAMUR_E2399,
  HAMUR_E2401,
} from "../shared/diagnostics/texts/server.ts"
import { createError } from "../app/error.ts"
import { stringify } from "../shared/serialize.ts"
import { matchesETag } from "../shared/static.ts"
import { addPrerenderCheck, collectsChecks, isPrerender } from "../shared/prerender.ts"
import { documentHeaders } from "../shared/document-headers.ts"
import { stripBase } from "../shared/url.ts"
import { ask } from "./answer-mask.ts"
import { BUILTIN_CACHE_PROFILES, type CacheProfile } from "./cache-profile.ts"
import {
  expireMemoryKey,
  expiredSince,
  memoryGeneration,
  MemoryCacheIndex,
  clearSubscriptionGap,
} from "./cache-generation.ts"
import { checkCacheTag, implicitTags, layoutTag, pathTag, routeTag } from "./cache-tag.ts"
import { currentRuns, noteNoStore, requestStore, withCallers, withEvent, type CallRun } from "./context.ts"
import { isDraftRequest, skipsCaches } from "./draft.ts"
import { createEvent, eventInternals, eventStage, inputOf, isEvent, reportError, type HamurEvent } from "./event.ts"
import {
  eventHandler,
  holdBody,
  isBufferedBody,
  markReadyBody,
  NULL_BODY_STATUS,
  toEventHandler,
  toResponse,
  type EventHandler,
  type HandlerFunction,
  type HandlerObject,
} from "./handler.ts"
import { flushSignedCookies, hasSignedCookies } from "./cookie.ts"
import {
  adoptSessionHeaderUse,
  flushSessions,
  hasSessionWrites,
  sessionHeaderUse,
  withSessionHeaders,
  type SessionHeader,
} from "./session.ts"
import {
  memoryValues,
  memoryResponse,
  writeMemoryResponse,
  memoryMountHalfCap,
  namedMount,
  storageMountDriver,
  useStorage,
} from "./storage/index.ts"
import { inheritTaints } from "./taint.ts"
import { noteCacheState } from "./fetch-log.ts"
import { askerOf, callerChain, callerOf, linkRequest, runningFor } from "./telemetry/request-id.ts"
import { addServerTiming } from "./telemetry/server-timing.ts"
import { activeTrace, inSpan, isStreamBody, markStreamBody, type RecordingSpan } from "./telemetry/trace.ts"
import {
  allowedCookieHeader,
  allowedSearch,
  cacheBases,
  cacheHooks,
  cacheVariantOf,
  keyAllow,
  shown,
  variantKey,
  type KeyAllow,
} from "./cache-key.ts"
import { watchForkReads } from "./static-guard.ts"
import { cacheSite } from "./utils.ts"
import { resolveKeyTenant, runningAppTenants, unownedRequestHost, type TenantResolver } from "./tenant-source.ts"
import { requestHeaders } from "./static-guard.ts"
import { inFlight, LiveSet, perOwner } from "./in-flight.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"

export interface CacheOptions<Args extends unknown[] = unknown[], T = unknown> {
  /** Seconds an entry is fresh; without it the `profile` or `server.cache.defaults.maxAge` gives it. */
  maxAge?: number
  /** A named lifetime: a built-in (`seconds`, `minutes`, `hours`, `days`, `weeks`, `max`) or a `server.cache.profiles` entry. */
  profile?: string
  /** Serve a stale entry at once and refresh it in the background (default `true`). */
  swr?: boolean
  /** Seconds past `maxAge` a stale entry may still be served; without it, no limit. */
  staleMaxAge?: number
  getKey?: (...args: Args) => string | Promise<string>
  /** The storage mount (default the cache provider of the entry's kind), or the tiers of a multi-tier cache, fastest first: a read returns from the first that holds a valid entry and back-fills the earlier ones, a fill writes every tier. */
  base?: string | string[]
  /** Seconds a fill may run before its waiters get a 504 and nothing is stored (default `30`); `0` or `Infinity` waits indefinitely. */
  maxResolveTime?: number
  /** Cache tags of the entry, which `revalidateTag` reaches; a function gets the call's arguments. */
  tags?: string[] | ((...args: Args) => string[] | Promise<string[]>)
  /** Seconds the entry a fill stores is fresh, read from its value; a value that is not a positive number keeps `maxAge`, and a shorter `cacheLife` wins. */
  getMaxAge?: (entry: CacheEntry<T>) => number
  /** `true` runs the handler or function as is, reading and writing nothing; a handler gets the real event. */
  shouldBypassCache?: (...args: Args) => boolean | Promise<boolean>
  /** `true` removes the entry before the read, so this call fills it. */
  shouldInvalidateCache?: (...args: Args) => boolean | Promise<boolean>
  /** Runs on every read of an entry; `false` treats it as a miss. A throw counts as `false` and is a `cache` error. */
  validate?: (entry: CacheEntry<T>) => boolean
  /** Versions the entries in place of the function's source hash, so changing it misses every older entry. */
  integrity?: string
  /** Seconds an entry past its stale window is still kept and served to the requests that wait on a fill that throws or times out; a rule or `sendCacheControl` sends it as `stale-if-error`. */
  staleIfError?: number
}

export interface CachedFunctionOptions<Args extends unknown[], T> extends CacheOptions<Args, T> {
  /** Gives what the caller receives from the entry read or filled; `status` is how the call was answered. */
  transform?: (entry: CacheEntry<T>, info: { status: "hit" | "stale" | "miss" }) => T
  /** What storage gets for `value`, in place of the value itself. */
  serialize?: (value: T) => unknown
  /** The value of what `serialize` stored. */
  deserialize?: (stored: unknown) => T
}

export interface CachedHandlerOptions extends CacheOptions<
  [HamurEvent],
  { status: number; statusText: string; headers: [string, string][]; body: Uint8Array }
> {
  /** Request headers whose values are part of the key; only these reach the handler. */
  varies?: string[]
  /** `true` (default) keys on the whole query string; a list keys on those names only, sorted, and the handler sees no other parameter. */
  allowQuery?: true | string[]
  /** Only these cookies reach the handler and the key, and `Vary: Cookie` is sent; with `varies` naming `cookie` it throws. */
  allowCookies?: string[]
  /** `true` sends the cache status as `x-hamur-cache`, a string names the header, `false` sends none; without it `server.cache.statusHeader` decides. */
  statusHeader?: boolean | string
  /** `true` sends the `Cache-Control` a route rule with the same options sends; default `false`. */
  sendCacheControl?: boolean
  /** Runs after the built-in checks; `false` stores nothing and the response still answers its request. A throw counts as `false` and is a `cache` error. */
  shouldCache?: (response: Response, event: HamurEvent) => boolean | Promise<boolean>
  /** Bytes of body one entry may hold; a larger answer is sent and not stored. Default: half a `memory` mount's `maxBytes`, else no cap. */
  maxEntrySize?: number
  /** The request that fills an entry gets each chunk of the body at once while storage gets the whole body when it completes; other requests wait for the entry. */
  streamFill?: boolean
}

/** The plain-data options `server.cache.defaults` merges under every cache. */
export type CacheDefaults = Pick<
  CacheOptions,
  "maxAge" | "swr" | "staleMaxAge" | "profile" | "maxResolveTime" | "staleIfError"
> &
  Pick<CachedHandlerOptions, "maxEntrySize">

export type { CacheProfile }

export interface CacheConfig {
  profiles?: Record<string, CacheProfile>
  defaults?: CacheDefaults
  statusHeader?: boolean | string
}

let cacheConfig: { profiles: Record<string, CacheProfile>; defaults: CacheDefaults; statusHeader: boolean | string } = {
  profiles: BUILTIN_CACHE_PROFILES,
  defaults: {},
  statusHeader: false,
}

/** Called by the app handler with `server.cache`; without it the built-in profiles and no defaults. */
export function setCacheConfig(config?: CacheConfig): void {
  cacheConfig = {
    profiles: { ...BUILTIN_CACHE_PROFILES, ...config?.profiles },
    defaults: config?.defaults ?? {},
    statusHeader: config?.statusHeader ?? false,
  }
}

/** The values of the cache status header. */
export type CacheStatus = "HIT" | "STALE" | "MISS" | "REVALIDATED" | "BYPASS"

/** The header an answer carries its cache status in, `undefined` when none; the option wins over `server.cache.statusHeader`. */
export function statusHeaderName(option?: boolean | string): string | undefined {
  const value = option ?? cacheConfig.statusHeader
  return value === true ? "x-hamur-cache" : typeof value === "string" && value !== "" ? value : undefined
}

/** The answer with its cache status; the status is never stored in an entry, so it is added to each answer. */
export function withCacheStatus(response: Response, name: string | undefined, status: CacheStatus): Response {
  if (name === undefined || response.status === 101) return response
  try {
    response.headers.set(name, status)
    return response
  } catch {
    const copy = new Response(response.body, response)
    copy.headers.set(name, status)
    return isStreamBody(response) ? markStreamBody(copy) : copy
  }
}

const bypassed = new WeakMap<HamurEvent, string>()

/** A `GET`/`HEAD` request a cache would have taken and skipped, so `withBypassStatus` adds the header to its answer. */
export function markCacheBypass(event: HamurEvent, option?: boolean | string): void {
  const name = statusHeaderName(option)
  if (name === undefined) return
  bypassed.set(event, name)
  ask(event, "bypass status")
}

export function withBypassStatus(response: Response, event: HamurEvent): Response {
  return withCacheStatus(response, bypassed.get(event), "BYPASS")
}

function profileOf(name: string): CacheProfile {
  const found = Object.hasOwn(cacheConfig.profiles, name) ? cacheConfig.profiles[name] : undefined
  if (!found)
    throw new DiagnosticError(HAMUR_E2385, {
      name: JSON.stringify(name),
      known: Object.keys(cacheConfig.profiles).join(", "),
    })
  return found
}

export interface CacheSettings {
  maxAge?: number
  staleMaxAge?: number
  clientMaxAge?: number
  swr?: boolean
  maxResolveTime?: number
  staleIfError?: number
}

/** Lowest first, `server.cache.defaults`, the profile, then the options' own fields. */
export function cacheSettings(options: Lifetime): CacheSettings {
  const { defaults } = cacheConfig
  const name = options.profile ?? defaults.profile
  const profile = name === undefined ? undefined : profileOf(name)
  return {
    maxAge: options.maxAge ?? profile?.maxAge ?? defaults.maxAge,
    staleMaxAge: options.staleMaxAge ?? profile?.staleMaxAge ?? defaults.staleMaxAge,
    clientMaxAge: profile?.clientMaxAge,
    swr: options.swr ?? defaults.swr,
    maxResolveTime: options.maxResolveTime ?? defaults.maxResolveTime,
    staleIfError: options.staleIfError ?? defaults.staleIfError,
  }
}

/** What `cacheLife` set for an entry: `maxAge`, `staleMaxAge` and `clientMaxAge`, `null` where the profile gives none. */
export type CacheLife = [maxAge: number, staleMaxAge: number | null, clientMaxAge: number | null]

type TagVersions = [expire: number, stale: number]
type StoredTag = [tag: string, expire: number, stale: number]

/** A fill running on a cache fork: its tags with the versions read for them, and the revalidation sequence when it started. */
export interface CacheFill {
  tags: Map<string, TagVersions | undefined>
  start: number
  /** First expiry of each tag during this fill, or Infinity when only marked stale. */
  revalidated?: Map<string, number>
  /** Set when a read it made came from a fill that was not stored, so this one is not stored either. */
  unstorable?: boolean
  /** The shortest lifetime `cacheLife` set during the fill. */
  life?: CacheLife
  /** Set on a fill that only gathers tags (an `isr` seed's prerender, a CDN-kept `isr` answer): nothing stores it, so `cacheLife` changes nothing. */
  tagsOnly?: true
  /** `noStore` ran within the fill: nothing stores it, its answer goes to its own request and the stored entry is evicted. */
  noStore?: true
  /** An authorization check ran within the fill, so a caller that waited for it runs its own. */
  checked?: true
  /** The request that runs the fill left the caches before it ended, so the callers that waited for it share a new one. */
  skipped?: true
  /** `leaveCache` ran within the fill: what it gives is dropped, and each caller that asked for it runs on its own. */
  left?: true
  /** Set when a streamed answer of the fill is handed to its request before its body ended. */
  begun?: true
  /** The version reads `cacheTag` started, which the fill awaits before it stores. */
  reads?: Promise<void>[]
  /** Set when the fill's run returned; `cacheTag` then starts no read of its own, and the fill's final version read covers the tag. */
  ended?: true
  /** Set once the callers have its value or its failure, the `reason`; `onSettled` then ends the after work of its forks. */
  settled?: { reason: unknown }
  onSettled?: Array<() => void>
}

/** A stored entry; a handler's `value` is its stored answer, `{ status, statusText, headers, body }`. */
export interface CacheEntry<T = unknown> {
  value: T
  /** ms, when the fill stored it. */
  mtime: number
  /** The tag versions it was written under. */
  tags?: Array<[tag: string, expire: number, stale: number]>
  /** The lifetime `cacheLife` or `getMaxAge` set. */
  life?: CacheLife
  /** Set by `expire()`; the value is served stale once and refreshed. */
  expired?: true
}

type Entry<T> = CacheEntry<T>

type Answered<T> = {
  value: T
  entry?: Entry<T>
  tags: Array<[string, TagVersions | undefined]>
  unstorable?: true
  noStore?: true
  life?: CacheLife
  status?: "HIT" | "STALE" | "MISS"
  rescued?: true
  /** The fill of the request that asks made it: it answers that request even when the request left the caches since. */
  own?: true
}

/** What a lookup gives a request that left the caches while it read, waited or filled: nothing of it is used, and the caller runs uncached. */
export const SKIPPED = Symbol("skipped")

const ABSENT = -1
const CONFLICT = -2

/** Two reads of one tag's versions: a counter one saw absent and the other saw created takes the created value; any other difference never matches. */
const merge = (a: TagVersions, b: TagVersions): TagVersions =>
  [0, 1].map((i) => (a[i] === b[i] || b[i] === ABSENT ? a[i]! : a[i] === ABSENT ? b[i]! : CONFLICT)) as TagVersions

export interface CachedResponse {
  status: number
  statusText: string
  headers: [string, string][]
  body: Uint8Array
}

interface LiveResponse {
  live: Response
}

/** An answer the build stored for a prerendered `isr` path, which a route-rule cache takes as its entry at a miss. */
export interface CacheSeed {
  status: number
  headers: [string, string][]
  body: Uint8Array
  /** ms; the build's time, so the entry ages from it. */
  mtime: number
  /** The tags the prerender's render added (`cacheTag`, cached reads), besides the implicit and option tags. */
  tags?: string[]
}

type Seed<T> = () => Promise<{ value: T; mtime: number; tags?: string[] } | undefined>

type Produced = CachedResponse | LiveResponse

const encoder = new TextEncoder()

const hex = Array.from({ length: 256 }, (_, byte) => byte.toString(16).padStart(2, "0"))

let shortDigest: ((bytes: Uint8Array) => string) | undefined

export function setShortCacheDigest(digest: typeof shortDigest): void {
  shortDigest = digest
}

export async function sha256(text: string): Promise<string> {
  const bytes = encoder.encode(text)
  // Bound synchronous work by encoded bytes, including for keys supplied by the request.
  if (shortDigest && bytes.byteLength <= 1024) return shortDigest(bytes)
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
  let result = ""
  for (const byte of digest) result += hex[byte]
  return result
}

/** `W/"<32 hex>"` (`"<32 hex>"` when `strong`), the first 16 bytes of SHA-256 of the body. */
export async function bodyETag(body: Uint8Array, strong = false): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", body as BufferSource))
  return `${strong ? "" : "W/"}"${Array.from(digest.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("")}"`
}

/** The stored headers with an `etag` from the body and a `last-modified` from `time`, each unless the answer set one. */
export async function withValidators(
  headers: [string, string][],
  body: Uint8Array,
  time: number,
): Promise<[string, string][]> {
  const names = new Set(headers.map(([name]) => name.toLowerCase()))
  const added: [string, string][] = []
  if (!names.has("etag")) added.push(["etag", await bodyETag(body)])
  if (!names.has("last-modified")) added.push(["last-modified", new Date(time).toUTCString()])
  return added.length ? [...headers, ...added] : headers
}

/** RFC 9110 §13.1.3: `if-none-match` decides when present; otherwise `if-modified-since` at or after `last-modified`, to the second. */
export function validatorsMatch(request: Pick<Headers, "get">, answer: Headers): boolean {
  const ifNoneMatch = request.get("if-none-match")
  if (ifNoneMatch !== null) {
    const etag = answer.get("etag")
    return etag !== null && matchesETag(ifNoneMatch, etag)
  }
  const date = request.get("if-modified-since")
  if (date === null) return false
  const since = Date.parse(date)
  const modified = Date.parse(answer.get("last-modified") ?? "")
  return !Number.isNaN(since) && !Number.isNaN(modified) && Math.floor(modified / 1000) <= Math.floor(since / 1000)
}

const NOT_MODIFIED_HEADERS = ["etag", "last-modified", "cache-control", "expires", "vary", "content-location"]
const notModifiedEvents = new WeakSet<HamurEvent>()

/** The `304` of an answer whose validators matched: the headers RFC 9110 §15.4.5 asks for and no body. */
export function notModifiedResponse(answer: Headers, event: HamurEvent): Response {
  const headers = new Headers()
  for (const name of NOT_MODIFIED_HEADERS) {
    const value = answer.get(name)
    if (value !== null) headers.set(name, value)
  }
  notModifiedEvents.add(event)
  return new Response(null, { status: 304, headers })
}

/** True when `notModifiedResponse` answered this event. */
export function answeredNotModified(event: HamurEvent): boolean {
  return notModifiedEvents.has(event)
}

function seconds(value: unknown, name: string, positive: boolean): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || (positive && value === 0)) {
    throw new DiagnosticError(HAMUR_E2386, { name, kind: positive ? "positive" : "non-negative" })
  }
  return value
}

/** A byte cap, a positive safe integer. */
function entrySize(value: unknown, owner: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new DiagnosticError(HAMUR_E2387, {
      owner,
      got: typeof value === "string" ? JSON.stringify(value) : String(value),
    })
  }
  return value
}

/** The fill deadline in milliseconds, `undefined` when off; past `setTimeout`'s 32-bit range it is off too. */
function resolveTime(value: unknown): number | undefined {
  if (value === undefined) value = 30
  if (typeof value !== "number" || Number.isNaN(value) || value < 0) {
    throw new DiagnosticError(HAMUR_E2388, { got: typeof value === "string" ? JSON.stringify(value) : String(value) })
  }
  const ms = value * 1000
  return ms > 0 && ms <= 2147483647 ? ms : undefined
}

type Lifetime = Pick<CacheOptions, "maxAge" | "staleMaxAge" | "swr" | "maxResolveTime" | "profile" | "staleIfError">

/** A fetch's lifetime separates pending fills and refresh failures, never stored responses. */
export function fetchLifetime({ maxAge, swr, staleMaxAge, profile, maxResolveTime, staleIfError }: Lifetime) {
  const options = { maxAge, swr, staleMaxAge, profile, maxResolveTime, staleIfError }
  validateLifetime(options)
  const id = Object.values(options)
    .map((value) => (typeof value === "string" ? JSON.stringify(value) : String(value)))
    .join(",")
  return { options, id }
}

function validateLifetime(options: Lifetime): void {
  if (options.maxAge !== undefined) seconds(options.maxAge, "maxAge", true)
  if (options.staleMaxAge !== undefined) seconds(options.staleMaxAge, "staleMaxAge", false)
  if (options.maxResolveTime !== undefined) resolveTime(options.maxResolveTime)
  if (options.staleIfError !== undefined) seconds(options.staleIfError, "staleIfError", false)
}

interface Settled {
  maxAge: number
  staleMaxAge: number | undefined
  swr: boolean
  maxResolveTime: number | undefined
  clientMaxAge: number | undefined
  staleIfError: number | undefined
}

/** Seconds an entry is served from its `mtime`: the whole stale window, or without `swr` the fresh one; `undefined` when stale entries are served without limit. */
function servedFor(s: Settled, life: CacheLife | undefined): number | undefined {
  const maxAge = life?.[0] ?? s.maxAge
  const staleMaxAge = life ? (life[1] ?? s.staleMaxAge) : s.staleMaxAge
  return s.swr ? (staleMaxAge === undefined ? undefined : maxAge + staleMaxAge) : maxAge
}

/** Seconds a storage driver keeps an entry: the time it is served, then `staleIfError` more. */
function lifeTtl(s: Settled, life: CacheLife | undefined): number | undefined {
  const served = servedFor(s, life)
  return served === undefined ? undefined : served + (s.staleIfError ?? 0)
}

/** ms after a failed refresh of a key before another is started. */
const RETRY_AFTER = 10_000

const reportedFills = new WeakSet<Promise<unknown>>()

/** One report per failed fill, though every request that waited on it sees its error. */
const reportOnce =
  (fill: Promise<unknown>, fail: Fail): Fail =>
  (error) => {
    if (reportedFills.has(fill)) return
    reportedFills.add(fill)
    fail(error)
  }

type Fail = (error: unknown) => void
/** Runs a fill; `signal` aborts at the fill's deadline, `fill` goes on the cache fork it runs on, and `waited` is set when the caller that started it waits for it. */
type Produce<T> = (signal?: AbortSignal, fill?: CacheFill, waited?: boolean) => Promise<T>

/** A failed read, write or background refresh of an entry is a `cache` error that no answer carries. */
const failOf =
  (event: HamurEvent | undefined): Fail =>
  (error) =>
    void reportError(event, error, "cache", { handled: false })

/** The mount that holds one kind of entry. */
export type CacheProvider = "cache:pages" | "cache:handlers" | "cache:functions" | "cache:tags"

/** The provider's mount when the config, `mountStorage` or the build named it, else `cache`. */
export function providerMount(provider: CacheProvider): string {
  return namedMount(provider) ? provider : "cache"
}

/** The tag index is one place for every entry, whatever its `base`. */
const tagIndex = () => useStorage(providerMount("cache:tags"))

// Keep only the storage key, never a request's pending digest or the counters another instance can change.
const tagKeys = new Map<string, string>()
const MAX_TAG_KEYS = 1024

async function tagKey(tag: string): Promise<string> {
  let key = tagKeys.get(tag)
  if (!key) {
    key = `tags:${await sha256(tag)}`
    tagKeys.set(tag, key)
    if (tagKeys.size > MAX_TAG_KEYS) tagKeys.delete(tagKeys.keys().next().value!)
  }
  return key
}

const counterKey = async (tag: string, stale: boolean) => `${await tagKey(tag)}${stale ? ":stale" : ""}`

/** When a tag was last revalidated, in ms, which a seed built before it must not answer for. */
const revalidatedAtKey = async (tag: string) => `${await tagKey(tag)}:at`

/** Whether one of `tags` was revalidated after `time`. */
async function revalidatedSince(tags: string[], time: number): Promise<boolean> {
  if (!tags.length) return false
  const items = await tagIndex().getItems(await Promise.all(tags.map(revalidatedAtKey)))
  return items.some(({ value }) => typeof value === "number" && value > time)
}

/**
 * Records that the answers of the app path `path` are too old from now on, so a seed built before is not planted; it moves no tag version.
 * True when the tag index is a `memory` mount another instance must record it in too; `remote`, a call another instance sent, writes to such a mount only.
 */
export async function recordPathInvalidation(path: string, remote: boolean): Promise<boolean> {
  const memory = (remote || cacheBroadcast !== undefined) && (await inMemory(providerMount("cache:tags")))
  const tag = pathTag(path)
  if (tag && (memory || !remote)) await tagIndex().setItem(await revalidatedAtKey(tag), Date.now())
  return memory
}

async function tagVersions(tags: string[]): Promise<TagVersions[]> {
  if (!tags.length) return []
  const keys: string[] = []
  let pending: Promise<void>[] | undefined
  const add = (i: number, key: string) => {
    keys[2 * i] = key
    keys[2 * i + 1] = `${key}:stale`
  }
  tags.forEach((tag, i) => {
    const key = tagKeys.get(tag)
    if (key) add(i, key)
    else (pending ??= []).push(tagKey(tag).then((key) => add(i, key)))
  })
  if (pending) await Promise.all(pending)
  const base = providerMount("cache:tags")
  const local = memoryValues(base, keys)
  const items = local ? undefined : await useStorage(base).getItems(keys)
  // a stored version is at least 1, so a counter the driver lost never matches one
  const count = (value: unknown) => (typeof value === "number" && Number.isSafeInteger(value) ? value : ABSENT)
  const version = (i: number) => count(local ? local[i] : items![i]?.value)
  return tags.map((_, i): TagVersions => [version(2 * i), version(2 * i + 1)])
}

let sequence = 0
/** The fills running in this process; on Workers one whose request ended goes with that request. */
const liveFills = new LiveSet<CacheFill>()

function revalidatedDuring(fill: CacheFill, read = Infinity): boolean {
  if (!fill.revalidated || fill.start >= read) return false
  for (const tag of fill.tags.keys()) {
    const expired = fill.revalidated.get(tag)
    if (expired !== undefined && expired <= read) return true
  }
  return false
}

/** Reads the versions of the fill's tags that have none yet, merged with any a nested read gave meanwhile. */
async function settle(fill: CacheFill): Promise<void> {
  const missing = [...fill.tags].filter(([, versions]) => !versions).map(([tag]) => tag)
  const versions = await tagVersions(missing)
  missing.forEach((tag, i) => {
    const current = fill.tags.get(tag)
    fill.tags.set(tag, current ? merge(current, versions[i]!) : versions[i])
  })
}

const creating = inFlight<number>()

/**
 * The value of a counter the fill read as absent, created when it is still absent. A new counter starts at the current time, so one
 * the driver lost comes back at a version no older entry holds; concurrent fills of this process (of one request on Workers) share one
 * creation, and one that finds the counter made since its read takes that value. A revalidation in this process during the fill still
 * leaves it unstored.
 */
function createCounter(key: string): Promise<number> {
  return creating(key, async () => {
    const index = tagIndex()
    const current = await index.getItem(key)
    if (typeof current === "number" && Number.isSafeInteger(current) && current >= 1) return current
    return index.increment(key, Date.now())
  })
}

/** `versions` of `tag` with each counter read as absent created. */
async function withCounters(tag: string, versions: TagVersions): Promise<TagVersions> {
  if (!versions.includes(ABSENT)) return versions
  const made: TagVersions = [...versions]
  for (const i of [0, 1] as const) {
    if (made[i] === ABSENT) made[i] = await createCounter(await counterKey(tag, i === 1))
  }
  return made
}

async function createCounters(fill: CacheFill): Promise<void> {
  // Recheck each missing counter immediately before creating it, in tag order even when some keys are warm.
  for (const [tag, versions] of [...fill.tags]) {
    if (!versions?.includes(ABSENT)) continue
    const made = await withCounters(tag, versions)
    if (fill.tags.get(tag) === versions) fill.tags.set(tag, made)
  }
}

/** Reads the versions of `tags` for the fill now, creating a counter read as absent, so a revalidation after this read reaches the entry. */
async function readTags(fill: CacheFill, tags: string[]): Promise<void> {
  const read = await tagVersions(tags)
  const made: TagVersions[] = []
  for (const [i, tag] of tags.entries()) made.push(await withCounters(tag, read[i]!))
  tags.forEach((tag, i) => {
    const current = fill.tags.get(tag)
    fill.tags.set(tag, current ? merge(current, made[i]!) : made[i])
  })
}

/** The versions to store, `undefined` when one is unread, absent or in conflict. */
function storedVersions(fill: CacheFill): StoredTag[] | undefined {
  const tags: StoredTag[] = []
  for (const [tag, versions] of fill.tags) {
    if (!versions || versions[0] < 1 || versions[1] < 1) return undefined
    tags.push([tag, versions[0], versions[1]])
  }
  return tags
}

/** An inner read's tags join the outer fill, merged with the versions the outer read; an unstored inner fill leaves the outer unstored. */
function join(fill: CacheFill | undefined, answered: Answered<unknown>): void {
  if (!fill) return
  if (answered.unstorable) fill.unstorable = true
  if (answered.noStore) fill.noStore = true
  for (const [tag, versions] of answered.tags) {
    const current = fill.tags.get(tag)
    if (!versions) {
      if (!fill.tags.has(tag)) fill.tags.set(tag, undefined)
    } else fill.tags.set(tag, current ? merge(current, versions) : versions)
  }
}

/** The innermost fill a cached read joins: the event in context, else the in-process callers it was made for. */
function outerFill(): CacheFill | undefined {
  for (let event = requestStore()?.event; event; event = callerOf(inputOf(event))) {
    const fill = eventInternals(event).cacheFill
    if (fill) return fill
  }
  return undefined
}

const isDev = (import.meta as { dev?: boolean }).dev === true
const warnedOutside = new Set<string>()

/** True when `noStore` ran on this event or within a fill whose answer goes to it. */
export function calledNoStore(event: HamurEvent): boolean {
  return eventInternals(event).answer.noStore === true
}

function fillsOn(event: HamurEvent): CacheFill[] {
  const { cacheFill, givenFills } = eventInternals(event)
  return [...(cacheFill ? [cacheFill] : []), ...(givenFills ?? [])]
}

/**
 * Marks every fill `event` runs within as unstorable, and gives `private, no-store` to the event and to each one up to the
 * request the outermost cache fork answers. Where a read of a page runs or joined the running call, its page gets it too.
 */
export function markNoStore(event: HamurEvent): void {
  const refused = refusedWith(event)
  const pages = noteNoStore(refused)
  for (const at of refused) refuseCaches(at, pages.size > 0)
  for (const page of pages) if (!refused.includes(page)) refuseReadPage(page)
}

/** `markNoStore` for the page of `event`, asked for by one of its reads or by one that never ended. */
export function refuseReadPage(event: HamurEvent): void {
  for (const at of refusedWith(event)) refuseCaches(at, true)
}

/** Marks the fills `event` runs within, and gives the events whose answers leave the caches with it. */
function refusedWith(event: HamurEvent): HamurEvent[] {
  const chain = callerChain(event)
  const inner = runningFor(event)
  for (const at of [...inner, ...chain]) for (const fill of fillsOn(at)) fill.noStore = true
  const reach = chain.findLastIndex((at) => eventInternals(at).cacheFork) + 1
  return [...inner.filter((at) => eventInternals(at).cacheFork), ...chain.slice(0, reach + 1)]
}

function refuseCaches(event: HamurEvent, byRead: boolean): void {
  const { answer } = eventInternals(event)
  answer.noStore = true
  if (byRead) answer.readNoStore = true
  ask(event, "cdn tags")
  documentHeaders(event.response.headers).set("cache-control", "private, no-store")
}

/** Throws where the platform keeps the answer of `event` for everyone, whatever its headers say, and a read of its page took it out of the caches. */
export function refuseKeptRead(event: HamurEvent): void {
  const { answer } = eventInternals(event)
  if (!answer.readNoStore || !answer.keptByPlatform || isDraftRequest(event)) return
  throw createError({
    status: 500,
    message: `${answer.keptPath ?? appPath(event)} has an isr rule and a read of the page took its answer out of the caches, with private, no-store, no-cache or a zero lifetime, or was cut off at app.streamTimeout; vercel keeps one answer for everyone; remove isr from its route rule`,
  })
}

/** True when an authorization check ran for this event's answer, which no CDN may then keep. */
export function answerWasChecked(event: HamurEvent): boolean {
  return eventInternals(event).answer.checked === true
}

/** An answer that depends on an authorization check is stored by no cache it is computed for; outside one its headers stay. */
export function keepUnstored(event: HamurEvent): void {
  const chain = [...runningFor(event), ...callerChain(event)]
  for (const at of chain) {
    eventInternals(at).answer.checked = true
    ask(at, "cdn tags")
    for (const fill of fillsOn(at)) fill.checked = true
  }
  if (chain.some((at) => eventInternals(at).cacheFork === true || fillsOn(at).length > 0)) markNoStore(event)
}

/**
 * Called for a request that meets an access rule, before the rule is checked: no cache outside the app may keep its answer, and no cache
 * of a caller stores what it gives. The route's own cache still may, since each request meets the rule before that cache answers. Throws
 * where the platform keeps the answer of the request, or of one that calls it; `guard` names the rule in the message, and `read` the
 * guarded path where the request reads it and is not at it.
 */
export function noteAccessRule(event: HamurEvent, guard: () => string, read?: string): void {
  const own = eventInternals(event).answer
  own.guarded = true
  keepUnstored(event)
  const current = requestStore()?.event
  if (current && current !== event) keepUnstored(current)
  const chain = [...callerChain(event), ...(current && current !== event ? callerChain(current) : [])]
  const kept = chain.find((at) => eventInternals(at).answer.keptByPlatform && !isDraftRequest(at))
  if (!kept) return
  const { answer } = eventInternals(kept)
  throw createError({
    status: 500,
    message: `${answer.keptPath ?? appPath(kept)} has an isr rule and ${read !== undefined ? `reads ${read}` : `${answer === own ? "is answered by" : "calls"} ${appPath(event)}`}, which ${guard()} guards; vercel keeps one answer for everyone; remove isr from its route rule`,
  })
}

/** Lists the handler `name`, which checks, for the prerender request `event` runs for. */
export function notePrerenderCheck(event: HamurEvent, name: string): void {
  if (!collectsChecks()) return
  for (const at of callerChain(event)) addPrerenderCheck(at.request, name)
  const runs: CallRun[] = []
  const seen = new Set<HamurEvent>()
  for (let at: HamurEvent | undefined = event; at && !seen.has(at);) {
    seen.add(at)
    const asker = askerOf(at.request)
    runs.push(...currentRuns(at), ...(asker?.runs ?? []))
    // `$fetch` without an event leaves no caller for `keepUnstored`
    for (const fill of fillsOn(at)) if (!fill.tagsOnly) fill.checked = fill.unstorable = true
    at = asker?.event ?? callerOf(inputOf(at))
  }
  noteRunChecks(runs, [name])
}

/** Keeps the handlers `names`, which check, with `runs` and every run that waits for one of them, and lists them for the page of each that is a read. */
export function noteRunChecks(runs: CallRun[], names: Iterable<string>): void {
  for (const run of withCallers(runs)) {
    const checks = (run.checks ??= new Set())
    for (const name of names) {
      checks.add(name)
      if (run.page) addPrerenderCheck(run.event.request, name, true)
    }
  }
}

/** The answer of `event` (default the request running now) and every cache it is computed for store nothing. */
export function noStore(event?: HamurEvent): void {
  const target = event ?? requestStore()?.event
  if (!target) throw new DiagnosticError(HAMUR_E2456, { call: "noStore()" })
  const prerendered = callerChain(target).find((at) => isPrerender(at.request))
  if (prerendered)
    throw createError({ status: 500, message: `${appPath(prerendered)} called noStore() and cannot be prerendered` })
  markNoStore(target)
}

/** Whether a fill that stores, not a tags-only one, runs on `event`, on a request it was called for, or around the code running now. */
function inStoringFill(event: HamurEvent): boolean {
  const running = (fill: CacheFill | undefined) => fill !== undefined && !fill.tagsOnly
  return (
    callerChain(event).some((at) => eventInternals(at).cacheFork === true || fillsOn(at).some(running)) ||
    running(outerFill())
  )
}

/**
 * From now on the request of `event` (default the request running now) and its in-process calls read, write and join no cache,
 * and its answer is `private, no-store`. It sets no cookie and turns no draft mode on.
 */
export function bypassCache(event?: HamurEvent): void {
  const target = event ?? requestStore()?.event
  if (!target) throw new DiagnosticError(HAMUR_E2456, { call: "bypassCache()" })
  const { answer } = eventInternals(target)
  if (answer.bypassed) return
  const prerendered = callerChain(target).find((at) => isPrerender(at.request))
  if (prerendered)
    throw createError({
      status: 500,
      message: `${appPath(prerendered)} called bypassCache() and cannot be prerendered`,
    })
  if (answer.answered || inStoringFill(target)) {
    for (const fill of [outerFill(), ...callerChain(target).flatMap(fillsOn)])
      if (fill && !fill.tagsOnly) fill.noStore = true
    throw new DiagnosticError(HAMUR_E2486, { path: appPath(target) })
  }
  answer.bypassed = true
  markNoStore(target)
}

/**
 * Takes the request of `event` out of every cache from inside a fill, for an answer that turns out to depend on who asks. A fill that has
 * not answered is dropped, and its request runs once more on its own event, `private, no-store`. `false` when the answer has begun and
 * so cannot be taken back: the caller then answers as for a visitor without a session, and nothing is stored. Throws where every
 * answer is kept, a prerender and an `isr` answer on vercel; `did` says in the message what the request did.
 */
export function leaveCache(event: HamurEvent, did: string): boolean {
  const current = requestStore()?.event
  const chains = [callerChain(event), ...(current && current !== event ? [callerChain(current)] : [])]
  const events = new Set(chains.flat())
  for (const at of events) {
    if (isPrerender(at.request))
      throw createError({
        status: 500,
        message: `${appPath(at)} was prerendered and ${did}; a prerendered file is for everyone; remove prerender from its route rule, or add the path to prerender.ignore when a crawled link led to it`,
      })
    if (eventInternals(at).answer.keptByPlatform && !isDraftRequest(at))
      throw createError({
        status: 500,
        message: `${appPath(at)} has an isr rule and ${did}; vercel keeps one answer for everyone; remove isr from its route rule`,
      })
  }
  const fills = [...events].flatMap(fillsOn).filter((fill) => !fill.tagsOnly)
  const open = fills.filter((fill) => !fill.begun && !fill.ended)
  for (const fill of fills) fill.noStore = true
  for (const fill of open) fill.left = true
  const pages = noteNoStore([...events])
  for (const at of events) refuseCaches(at, pages.size > 0)
  for (const page of pages) if (!events.has(page)) refuseReadPage(page)
  const asked = chains.map((chain) => eventInternals(chain.at(-1)!).answer)
  if (fills.length ? !open.length : asked.some((answer) => answer.answered && answer.storable?.())) return false
  for (const answer of asked) answer.bypassed = true
  return true
}

/**
 * Adds tags to the fill running on `event` and resolves once the versions of those new to it are read, so a revalidation after
 * that reaches the entry; on an event that is no cache fork it does nothing and resolves at once. A bad tag throws at the call.
 */
export function cacheTag(event: HamurEvent, ...tags: string[]): Promise<void> {
  for (const tag of tags) checkCacheTag(tag, false)
  const fill = eventInternals(event).cacheFill
  if (!fill) {
    warnOutside(event, `cacheTag() ran outside a cached answer on ${event.url.pathname}; it tags nothing there`)
    return Promise.resolve()
  }
  const added = [...new Set(tags)].filter((tag) => !fill.tags.has(tag))
  for (const tag of added) fill.tags.set(tag, undefined)
  if (fill.tagsOnly || fill.ended) return Promise.resolve()
  if (added.length) (fill.reads ??= []).push(readTags(fill, added))
  return Promise.all(fill.reads ?? []).then(
    () => undefined,
    () => undefined,
  )
}

function warnOutside(event: HamurEvent, message: string): void {
  if (!isDev || warnedOutside.has(message) || skipsCaches(event)) return
  warnedOutside.add(message)
  event.log.child({ name: "hamur" }).warn(diagnostic("HAMUR_W2028", message))
}

function storedLife(value: unknown): value is CacheLife {
  const [maxAge, staleMaxAge, clientMaxAge] = Array.isArray(value) && value.length === 3 ? value : []
  const seconds = (item: unknown) => typeof item === "number" && Number.isFinite(item) && item >= 0
  return (
    seconds(maxAge) &&
    maxAge > 0 &&
    (staleMaxAge === null || seconds(staleMaxAge)) &&
    (clientMaxAge === null || seconds(clientMaxAge))
  )
}

/** Sets the lifetime of the fill running on `event`, the shortest `maxAge` winning; on an event that is no cache fork it does nothing. */
export function cacheLife(event: HamurEvent, profile: string | CacheProfile): void {
  let named: CacheProfile
  if (typeof profile === "string") named = profileOf(profile)
  else {
    if (typeof profile !== "object" || profile === null)
      throw new DiagnosticError(HAMUR_E2389, { got: String(profile) })
    seconds(profile.maxAge, "maxAge", true)
    if (profile.staleMaxAge !== undefined) seconds(profile.staleMaxAge, "staleMaxAge", false)
    if (profile.clientMaxAge !== undefined) seconds(profile.clientMaxAge, "clientMaxAge", false)
    named = profile
  }
  const fill = eventInternals(event).cacheFill
  if (fill && !fill.tagsOnly) {
    if (!fill.life || named.maxAge < fill.life[0])
      fill.life = [named.maxAge, named.staleMaxAge ?? null, named.clientMaxAge ?? null]
    return
  }
  warnOutside(event, `cacheLife() ran outside a cached answer on ${event.url.pathname}; it changes nothing there`)
}

/** Moves the version of each tag, so every entry that holds one misses (`"expire"`) or is served stale once and refreshed (`"stale"`). */
export async function revalidateTag(tags: string | string[], options?: { mode?: "expire" | "stale" }): Promise<void> {
  const mode = options?.mode ?? "expire"
  if (mode !== "expire" && mode !== "stale")
    throw new DiagnosticError(HAMUR_E2390, { got: typeof mode === "string" ? JSON.stringify(mode) : String(mode) })
  const list = [...new Set((Array.isArray(tags) ? tags : [tags]).map((tag) => checkCacheTag(tag, true)))]
  if (!list.length) return
  await revalidateTags(list, mode, ["revalidateTag", [list, mode]])
}

/** `revalidateTag` that resolves whether the call went out to the other instances: `false` when `server.pubsub` could not send it, and `true` where no message is needed. */
export function expireTags(tags: string[]): Promise<boolean> {
  const list = [...new Set(tags.map((tag) => checkCacheTag(tag, true)))]
  return revalidateTags(list, "expire", ["revalidateTag", [list, "expire"]])
}

/** Moves the versions of `list`; a call made here (`call`) then goes to the other instances, `false` when it could not, and to the CDN, a call another instance sent does neither. */
async function revalidateTags(
  list: string[],
  mode: "expire" | "stale",
  call?: [CacheInvalidation, unknown[]],
): Promise<boolean> {
  sequence++
  const histories = new Set<Map<string, number>>()
  const recent = new Map<string, number>()
  for (const fill of liveFills) histories.add((fill.revalidated ??= recent))
  for (const changes of histories) {
    for (const tag of list) {
      const first = changes.get(tag)
      if (first === undefined || (first === Infinity && mode === "expire"))
        changes.set(tag, mode === "expire" ? sequence : Infinity)
    }
  }
  const index = tagIndex()
  await Promise.all(
    list.map(async (tag) => {
      const key = await counterKey(tag, mode === "stale")
      const advance = async () => {
        // a counter this call created starts at the current time, as a fill's does, so it never returns to a version an older entry holds
        if ((await index.increment(key)) === 1) await index.increment(key, Date.now() - 1)
      }
      try {
        await index.setItem(await revalidatedAtKey(tag), Date.now())
      } catch (error) {
        await advance().catch(() => {})
        throw error
      }
      await advance()
    }),
  )
  if (!call) return true
  const isSent = await broadcast(call[0], call[1], () => inMemory(providerMount("cache:tags")))
  if (!cdnPurge) return isSent
  const event = requestStore()?.event
  const sent = purgeCdn(list, mode)
  if (event) event.waitUntil(sent)
  else await sent
  return isSent
}

/** Purges `tags` from the CDN alone, where no cache entry holds them, and resolves whether all of it worked, `undefined` where nothing purges; a failure is logged. */
export async function purgeCdn(tags: string[], mode: "expire" | "stale"): Promise<boolean | undefined> {
  const purge = cdnPurge
  if (!purge) return undefined
  const report = failOf(requestStore()?.event)
  let purged = true
  const fail = (error: unknown) => {
    purged = false
    report(error)
  }
  try {
    if ((await purge(tags, mode, fail)) === false) return undefined
  } catch (error) {
    fail(error)
  }
  return purged
}

/** Sends `tags` to the host's purge API, `false` when it sent nothing; `fail` reports a call that failed, which never fails the revalidation. */
export type CdnPurge = (
  tags: string[],
  mode: "expire" | "stale",
  fail: (error: unknown) => void,
) => Promise<void | false>

/** Whether the preset's CDN keeps answers, and whether a purge of them has its credentials. */
export type CdnPurgeState = "none" | "ready" | "no-credentials"

let cdnPurge: CdnPurge | undefined
let purgeState: () => CdnPurgeState = () => "none"

/** Called by the cloudflare, netlify and vercel presets so `revalidateTag` and `revalidatePath` purge the CDN; `state` is given by those whose CDN keeps answers. */
export function setCdnPurge(purge: CdnPurge | undefined, state: () => CdnPurgeState = () => "none"): void {
  cdnPurge = purge
  purgeState = state
}

/** `"none"` on a preset whose platform keeps no answer and, without credentials, on netlify in an app with tenants, `"no-credentials"` where one keeps them and nothing can purge them. */
export function cdnPurgeState(): CdnPurgeState {
  return purgeState()
}

/** The cache calls `server.pubsub` carries to the other instances. */
export type CacheInvalidation = "revalidateTag" | "revalidatePath" | "expire" | "invalidateRouteCache"

type CacheBroadcast = (call: CacheInvalidation, args: unknown[]) => Promise<boolean>

let cacheBroadcast: CacheBroadcast | undefined

/** Called by `server.pubsub` so an invalidation that reached a `memory` mount is sent to the other instances; the send never rejects, and resolves `false` for a message that did not go out. */
export function setCacheBroadcast(send: CacheBroadcast | undefined): void {
  cacheBroadcast = send
  if (!send) clearSubscriptionGap()
}

/** True when mount `name` writes through the `memory` driver, which no other instance shares. */
async function inMemory(name: string): Promise<boolean> {
  try {
    return (await storageMountDriver(name))?.driver === "memory"
  } catch {
    return false
  }
}

/** Sends `call` to the other instances when `server.pubsub` is on and `memory` says a `memory` mount was reached; a shared driver needs no message. `false` when one was needed and did not go out. */
async function broadcast(call: CacheInvalidation, args: unknown[], memory: () => Promise<boolean>): Promise<boolean> {
  const send = cacheBroadcast
  return !send || !(await memory()) || send(call, args)
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string")

const pendingKeys = perOwner(() => new MemoryCacheIndex())

// Every unvaried handler has the same empty last part. Retain its digest, never request inputs or a pending promise.
let emptyDigest: string | undefined
const partDigest = (part: string) =>
  part === "" ? (emptyDigest ?? sha256(part).then((digest) => (emptyDigest = digest))) : sha256(part)
const storedKey = async (id: string, parts: string[]) => [id, ...(await Promise.all(parts.map(partDigest)))].join(":")

/**
 * Runs an invalidation another instance sent on this instance's `memory` mounts only, and sends nothing back. A call it does
 * not know, or arguments of the wrong form, throw a `TypeError`.
 */
export async function applyCacheInvalidation(call: string, args: unknown[]): Promise<void> {
  if (call === "revalidateTag" || call === "revalidatePath") {
    let tags: string[]
    let mode: "expire" | "stale" = "expire"
    if (call === "revalidateTag") {
      const [list, given] = args
      if (!isStrings(list) || (given !== "expire" && given !== "stale"))
        throw new TypeError("revalidateTag takes a list of tags and a mode")
      tags = [...new Set(list.map((tag) => checkCacheTag(tag, true)))]
      mode = given
    } else {
      const tag = revalidationTag(args[0] as string, args[1] as "page" | "layout" | undefined)
      tags = tag ? [tag] : []
    }
    if (tags.length && (await inMemory(providerMount("cache:tags")))) await revalidateTags(tags, mode)
    return
  }
  if (call === "expire") {
    const [id, parts, prefix] = args
    if (typeof id !== "string" || !isStrings(parts) || typeof prefix !== "boolean")
      throw new TypeError("expire takes a cache id, the key parts and a prefix flag")
    if (parts.length === 1 && (prefix ? id.startsWith("handlers:") : id.startsWith("functions:")))
      expireMemoryKey(id, await storedKey(id, parts))
    return
  }
  if (call === "invalidateRouteCache") {
    const [href] = args
    let url: URL
    try {
      url = new URL(href as string)
    } catch {
      throw new TypeError("invalidateRouteCache takes an absolute URL")
    }
    await routeCacheInvalidator?.(url, true)
    return
  }
  throw new TypeError(`${JSON.stringify(call)} is not a cache invalidation`)
}

const describe = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))

/** The implicit tag `revalidatePath(path, type)` revalidates, `undefined` when that tag is left out; its `TypeError`s are `revalidatePath`'s. */
export function revalidationTag(path: string, type?: "page" | "layout"): string | undefined {
  if (typeof path !== "string" || !path.startsWith("/") || /[?#]/.test(path))
    throw new DiagnosticError(HAMUR_E2391, {
      problem: `takes an app path that starts with "/" (got ${describe(path)})`,
    })
  if (type !== undefined && type !== "page" && type !== "layout")
    throw new DiagnosticError(HAMUR_E2391, { problem: `type must be "page" or "layout" (got ${describe(type)})` })
  if (type === "page") {
    const name = pageRouteResolver?.(path)
    if (name === undefined) throw new DiagnosticError(HAMUR_E2392, { path: JSON.stringify(path) })
    return routeTag(name)
  }
  if (path.includes("[")) {
    throw new DiagnosticError(
      HAMUR_E2393,
      type === "layout"
        ? { args: `${JSON.stringify(path)}, "layout"`, problem: 'takes a path prefix such as "/blog"' }
        : { args: JSON.stringify(path), problem: 'names a pattern; pass "page"' },
    )
  }
  const pathname = new URL(`http://app${path}`).pathname
  return type === "layout" ? layoutTag(pathname) : pathTag(pathname)
}

/** Revalidates the entries of one concrete path (`path:`), one page (`"page"`, `route:`) or one path prefix (`"layout"`, `layout:`), through `revalidateTag`. */
export async function revalidatePath(path: string, type?: "page" | "layout"): Promise<void> {
  const tag = revalidationTag(path, type)
  if (tag) await revalidateTags([tag], "expire", ["revalidatePath", type === undefined ? [path] : [path, type]])
  isrRevalidator?.(type === undefined ? { path: new URL(`http://app${path}`).pathname } : { path, type })
}

function storedTags(value: unknown): value is StoredTag[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        Array.isArray(item) &&
        item.length === 3 &&
        typeof item[0] === "string" &&
        Number.isSafeInteger(item[1]) &&
        Number.isSafeInteger(item[2]),
    )
  )
}

export function createCache<T>(
  kind: string,
  fn: Function,
  options: CacheOptions<never, T> & Pick<CachedFunctionOptions<never, T>, "serialize" | "deserialize">,
  valid: (value: unknown) => value is T,
  label = fn.name,
  owner = kind === "handlers" ? "defineCachedHandler" : "defineCachedFunction",
  provider: CacheProvider = kind === "handlers" ? "cache:handlers" : "cache:functions",
) {
  if (typeof fn !== "function")
    throw new DiagnosticError(HAMUR_E2394, {
      call: kind === "handlers" ? "defineCachedHandler" : "defineCachedFunction",
      verb: "needs",
    })
  validateLifetime(options)
  const fixed = options.base === undefined ? undefined : cacheBases(options.base, owner)
  // read per call, so a provider mounted at run time takes over from `cache`
  const tiers = () => fixed ?? [providerMount(provider)]
  const { integrity } = options
  if (integrity !== undefined && (typeof integrity !== "string" || integrity === ""))
    throw new DiagnosticError(HAMUR_E2395, { owner, got: shown(integrity) })
  const name = label.replace(/[^\w$-]/g, "") || "anonymous"
  if (integrity !== undefined && name === "anonymous") throw new DiagnosticError(HAMUR_E2396, { owner })
  let settled: { config: typeof cacheConfig; id?: string; value: Settled } | undefined

  /** The options with the profile and `server.cache.defaults` under them, read at the first call because the config reaches the runtime after the module defined the cache. */
  function settings(lifetime?: ReturnType<typeof fetchLifetime>): Settled {
    if (settled?.config === cacheConfig && settled.id === lifetime?.id) return settled.value
    const found = cacheSettings(lifetime?.options ?? options)
    if (found.maxAge === undefined)
      throw new DiagnosticError(HAMUR_E2397, {
        owner:
          kind === "fetch" ? owner : `${kind === "handlers" ? "defineCachedHandler" : "defineCachedFunction"}(${name})`,
      })
    seconds(found.maxAge, "maxAge", true)
    if (found.staleMaxAge !== undefined) seconds(found.staleMaxAge, "staleMaxAge", false)
    if (found.staleIfError !== undefined) seconds(found.staleIfError, "staleIfError", false)
    const value: Settled = {
      maxAge: found.maxAge,
      staleMaxAge: found.staleMaxAge,
      swr: found.swr ?? true,
      maxResolveTime: resolveTime(found.maxResolveTime),
      clientMaxAge: found.clientMaxAge,
      staleIfError: found.staleIfError || undefined,
    }
    settled = { config: cacheConfig, id: lifetime?.id, value }
    return value
  }
  // the value, not the promise, is kept: a define in a request on Workers must not hand later requests a promise of that request;
  // calls before it is known share one hash, so on Bun and Node concurrent lookups go on in the order they began
  let sourceHex: string | undefined
  const hashing = inFlight<string>()
  const source = async () =>
    (sourceHex ??= await hashing("", async () => (await sha256(integrity ?? fn.toString())).slice(0, 16)))
  const cacheId = async () => (kind === "fetch" ? kind : `${kind}:${name}:${await source()}`)
  /**
   * A fill in progress; `detached` once `invalidate` or `expire` named its key, so it stores nothing; `writing` while it writes; `runs`
   * the fills of its owner (`flightOwner`), which later lookups of that owner join.
   */
  type Run = {
    key: string
    /** Only a fill other callers can join has a key in its owner's map. */
    flight?: string
    start?: () => void
    call: Promise<Answered<T> | typeof SKIPPED>
    fill: CacheFill
    detached: boolean
    writing?: Promise<unknown>
    runs?: Map<string, Run>
  }
  /** The fills a lookup joins, the process's on Bun and Node and its own request's on Workers. */
  const runsOf = perOwner(() => new Map<string, Run>())
  const seeding = perOwner(() => new Set<string>())
  /** Every fill in progress whatever its owner, which `detach` reaches; on Workers a fill whose request ended goes with that request. */
  const inProgress = new LiveSet<Run>()
  /** Per key, when a refresh may run again after one failed. */
  const retryAt = new Map<string, { key: string; until: number }>()

  /** True while a key's last refresh failed less than `RETRY_AFTER` ago. */
  function backingOff(key: string): boolean {
    const until = retryAt.get(key)?.until
    if (until === undefined) return false
    if (until > Date.now()) return true
    retryAt.delete(key)
    return false
  }
  /** The keys an `expire` is rewriting: a fill that starts meanwhile stores nothing, so it cannot be overwritten by the older expired copy. */
  const expiring = new LiveSet<(key: string) => boolean>()
  /** Removes and clears, numbered as they start, so an `expire` that read an entry before one of them never writes it back. */
  type Removal = { generation: number; match: (key: string) => boolean; done: boolean }
  const removals = new LiveSet<Removal>()
  let generation = 0
  /** Writes of an entry read earlier (`expire`, a back-fill), which a remove waits for so it is never undone by one; per owner, as `runsOf`. */
  const lateWritesOf = perOwner(() => new Set<Promise<unknown>>())
  const lateWritesSettled = () => Promise.allSettled(lateWritesOf() ?? [])
  /** Every write, remove and expire, numbered as it starts, kept while a back-fill may still compare against it. */
  type Change = { sequence: number; match: (key: string) => boolean; done: boolean }
  const changes = new LiveSet<Change>()
  let changed = 0
  /** The reads that may still write back, each with the last change it saw and the changes running when it read. */
  type Watcher = { seen: number; open: Change[] }
  const watchers = new LiveSet<Watcher>()

  function beginChange(match: (key: string) => boolean): Change {
    const change: Change = { sequence: ++changed, match, done: false }
    changes.add(change)
    return change
  }

  /** Drops each finished change no open read can still compare against: begun before every open read saw, and running at none of their reads. */
  function release(): void {
    let oldest = Infinity
    const held = new Set<Change>()
    for (const watcher of watchers) {
      oldest = Math.min(oldest, watcher.seen)
      for (const change of watcher.open) held.add(change)
    }
    for (const change of changes)
      if (change.done && change.sequence <= oldest && !held.has(change)) changes.delete(change)
  }

  function endChange(change: Change): void {
    change.done = true
    release()
  }

  /** Taken before a read whose entry may be written back or served on error: `moved()` is true when a change of the key began since or was running then. */
  function watch(key: string, track: boolean) {
    // A remote expiration must reach a read that may backfill an empty memory
    // tier or rescue a failed fill, even while no local entry exists.
    const pending = track ? pendingKeys() : undefined
    pending?.add(key)
    const watcher: Watcher = { seen: changed, open: [...changes].filter((change) => !change.done) }
    watchers.add(watcher)
    return {
      moved: () =>
        [...changes].some(
          (change) => change.match(key) && (change.sequence > watcher.seen || watcher.open.includes(change)),
        ),
      end: () => {
        if (!watchers.delete(watcher)) return
        pending?.drop(key)
        release()
      },
    }
  }

  /** Runs `work` on every tier, or on `only`; a failed tier does not stop the others, and the first failure is thrown once all have settled. */
  async function everyTier(
    work: (storage: ReturnType<typeof useStorage>, base: string) => Promise<unknown>,
    only?: string[],
  ): Promise<void> {
    const results = await Promise.allSettled((only ?? tiers()).map((base) => work(useStorage(base), base)))
    const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected")
    if (failed) throw failed.reason
  }

  async function lateWrite(write: Promise<unknown>): Promise<void> {
    const writes = lateWritesOf()
    writes?.add(write)
    try {
      await write
    } finally {
      writes?.delete(write)
    }
  }

  async function removing(match: (key: string) => boolean, work: () => Promise<void>): Promise<void> {
    const removal: Removal = { generation: ++generation, match, done: false }
    removals.add(removal)
    const change = beginChange(match)
    try {
      await lateWritesSettled()
      await detach(match)
      await work()
    } finally {
      endChange(change)
      removal.done = true
      if (!expiring.size) removals.delete(removal)
    }
  }
  const getMaxAge: ((entry: Entry<T>) => unknown) | undefined = options.getMaxAge
  const optionTags = options.tags
  if (optionTags !== undefined && typeof optionTags !== "function") {
    if (!Array.isArray(optionTags))
      throw new DiagnosticError(HAMUR_E2398, { rule: "be an array of tags or a function that returns one" })
    for (const tag of optionTags) checkCacheTag(tag, false)
  }

  // A `$fetch` entry is keyed by the request alone, so every call site sharing the request shares the entry
  const storageKey = async (parts: string[]) => storedKey(await cacheId(), parts)

  /** The `tags` option for the call's arguments. */
  async function tagsOf(args: unknown[]): Promise<string[]> {
    if (optionTags === undefined) return []
    const list: unknown =
      typeof optionTags === "function" ? await Reflect.apply(optionTags, undefined, args) : optionTags
    if (!Array.isArray(list)) throw new DiagnosticError(HAMUR_E2398, { rule: "give an array of tags" })
    return list.map((tag) => checkCacheTag(tag, false))
  }

  // The first lookup after a remote expiration detaches only the affected fills.
  // A subscription gap reaches every key. Neither operation walks stored entries.
  let observed = 0
  let local: WeakSet<object> | undefined
  let recovering: Promise<void> | undefined
  async function recover(): Promise<void> {
    const next = memoryGeneration
    const memory = next ? await memoryTiers() : []
    if (memory.length) {
      const previous = observed
      const affected = (key: string) => expiredSince(key, previous)
      const change = beginChange(affected)
      try {
        await lateWritesSettled()
        await detach(affected)
      } finally {
        endChange(change)
      }
    }
    local = memory.length ? new WeakSet(memory.map((base) => useStorage(base))) : undefined
    observed = next
  }

  // Apply a peer's expiration with beginChange and detach before deciding
  // whether an earlier read can still be used. Recheck after each await.
  function recovery(key: string): Promise<void> | undefined {
    if (observed === memoryGeneration || !expiredSince(key, observed)) return
    return (recovering ??= recover().finally(() => {
      recovering = undefined
    }))
  }

  function forTier(base: string, key: string, entry: unknown) {
    return local?.has(useStorage(base)) && expiredSince(key, 0) && entry && typeof entry === "object"
      ? { ...entry, memoryGeneration: observed }
      : entry
  }

  // Multiple tiers can pass the stored object to another driver. Hooks can retain or change the graph.
  const http = valid === isCachedResponse && !getMaxAge
  function canUseRecords() {
    if (!http || (fixed && fixed.length !== 1)) return false
    try {
      return !("serialize" in options || "deserialize" in options || "validate" in options)
    } catch {
      return false
    }
  }

  function write(base: string, key: string, entry: Entry<unknown>, ttl: number | undefined, serialized?: true) {
    const storage = useStorage(base)
    const value = forTier(base, key, entry)
    const lifetime = ttl === undefined ? undefined : { ttl }
    if (
      !serialized &&
      canUseRecords() &&
      isCachedResponse(entry.value) &&
      (entry.tags === undefined || storedTags(entry.tags)) &&
      (entry.life === undefined || storedLife(entry.life)) &&
      Number.isFinite(entry.mtime)
    ) {
      const writing = writeMemoryResponse(base, key, value as Entry<CachedResponse>, lifetime)
      if (writing) return writing
    }
    return storage.setItem(key, value, lifetime)
  }

  type Found = { entry: Entry<T>; tier: number; stored: unknown }

  /** The entry of the first tier that holds a valid one; a tier that fails to read is a `cache` error and the next is read. */
  async function read(key: string, fail: Fail): Promise<Found | undefined> {
    for (const [tier, base] of tiers().entries()) {
      let stored: unknown
      let record
      try {
        record = canUseRecords() ? memoryResponse(base, key) : undefined
        stored = record ?? (await useStorage(base).getItem(key))
      } catch (error) {
        fail(error)
        continue
      }
      if (
        local?.has(useStorage(base)) &&
        stored &&
        typeof stored === "object" &&
        expiredSince(key, (stored as { memoryGeneration?: number }).memoryGeneration ?? 0)
      )
        stored = { ...stored, expired: true }
      const entry = check(stored, fail, record !== undefined)
      if (entry) return { entry, tier, stored }
    }
    return undefined
  }

  /**
   * Writes an entry found in a slower tier to the faster ones, with the storage time it has left, unless a write, remove or
   * expire of its key began after the read or was running at it.
   */
  async function backfill(
    s: Settled,
    key: string,
    found: Found,
    watcher: ReturnType<typeof watch>,
    fail: Fail,
  ): Promise<void> {
    try {
      let value = found.stored
      if (local?.has(useStorage(tiers()[found.tier]!))) {
        // Never promote a missed entry, or copy local metadata to a shared tier.
        const { memoryGeneration: version, ...stored } = value as Entry<unknown> & { memoryGeneration?: number }
        if (expiredSince(key, version ?? 0)) return
        value = stored
      }
      const ttl = lifeTtl(s, found.entry.life)
      const left = ttl === undefined ? undefined : ttl - (Date.now() - found.entry.mtime) / 1000
      let pending
      while ((pending = recovery(key))) await pending
      // no await between this check and the writes, so a change that began after the read always wins
      if ((left !== undefined && left <= 0) || watcher.moved()) return
      await lateWrite(
        Promise.all(
          tiers()
            .slice(0, found.tier)
            .map((base) =>
              useStorage(base)
                .setItem(key, forTier(base, key, value), left === undefined ? undefined : { ttl: left })
                .catch(fail),
            ),
        ),
      )
    } finally {
      watcher.end()
    }
  }

  function check(entry: unknown, fail: Fail, trusted: boolean): Entry<T> | undefined {
    if (!trusted && (typeof entry !== "object" || entry === null || !Object.hasOwn(entry, "value"))) return undefined
    const { value, mtime, tags, life, expired } = entry as Entry<unknown>
    if (!trusted) {
      if (tags !== undefined && !storedTags(tags)) return undefined
      if (life !== undefined && !storedLife(life)) return undefined
      if (expired !== undefined && expired !== true) return undefined
      if (typeof mtime !== "number" || !Number.isFinite(mtime)) return undefined
    }
    // A proxy can supply a hook even if the property check missed it.
    let revived: unknown = value
    if (options.deserialize) {
      try {
        revived = options.deserialize(value)
        trusted = false
      } catch (error) {
        fail(error)
        return undefined
      }
    }
    if (!trusted && !valid(revived)) return undefined
    const found: Entry<T> = { value: revived as T, mtime, tags, life, ...(expired ? { expired } : {}) }
    if (options.validate) {
      let ok: unknown
      try {
        ok = options.validate(found)
      } catch (error) {
        fail(error)
        return undefined
      }
      if (typeof ok !== "boolean") throw new DiagnosticError(HAMUR_E2399, { owner, hook: "validate", got: shown(ok) })
      if (!ok) return undefined
    }
    return found
  }

  /** `expired` when an expire version moved or cannot be read, `stale` when a stale version moved. */
  async function tagState(tags: StoredTag[] | undefined, fail: Fail): Promise<"fresh" | "stale" | "expired"> {
    if (!tags?.length) return "fresh"
    let versions: TagVersions[]
    try {
      versions = await tagVersions(tags.map(([tag]) => tag))
    } catch (error) {
      fail(error)
      return "expired"
    }
    if (tags.some(([, expire], i) => versions[i]![0] !== expire)) return "expired"
    return tags.some(([, , stale], i) => versions[i]![1] !== stale) ? "stale" : "fresh"
  }

  /**
   * The seed of a key's first miss, stored with the versions its tags have now, so a revalidation from here on reaches it. A key
   * is seeded at most once (the `seeded:` marker), never over an entry, and not when one of its tags was revalidated after the build.
   */
  async function planted(
    s: Settled,
    key: string,
    seed: Seed<T>,
    known: string[],
    fail: Fail,
    event: HamurEvent | undefined,
  ): Promise<Entry<T> | undefined> {
    const pending = seeding()
    if (pending?.has(key)) return undefined
    pending?.add(key)
    const watcher = watch(key, true)
    try {
      const storage = useStorage(tiers().at(-1)!)
      const marker = `seeded:${key}`
      if (await storage.hasItem(marker)) return undefined
      const found = await seed()
      if (!found || !valid(found.value) || !Number.isFinite(found.mtime) || skipsCaches(event)) return undefined
      if ((await storage.increment(marker)) !== 1) return undefined
      const names = [...new Set([...known, ...(found.tags ?? []).filter((tag) => typeof tag === "string")])]
      const fill: CacheFill = {
        tags: new Map<string, TagVersions | undefined>(names.map((tag) => [tag, undefined])),
        start: sequence,
      }
      await settle(fill)
      await createCounters(fill)
      const tags = storedVersions(fill)
      if (!tags || (await revalidatedSince(names, found.mtime))) return undefined
      const existing = await read(key, fail)
      if (existing) return existing.entry
      let recoveryWork
      while ((recoveryWork = recovery(key))) await recoveryWork
      if (watcher.moved() || skipsCaches(event)) return undefined
      const entry: Entry<T> = { value: found.value, mtime: found.mtime, ...(tags.length ? { tags } : {}) }
      const ttl = lifeTtl(s, undefined)
      await lateWrite(Promise.all(tiers().map((base) => write(base, key, entry, ttl).catch(fail))))
      return entry
    } catch (error) {
      fail(error)
      return undefined
    } finally {
      pending?.delete(key)
      watcher.end()
    }
  }

  /** `getMaxAge` of the entry a fill stores, unless `cacheLife` in the fill set a lifetime as short. */
  function lifeOf(fill: CacheFill, entry: Entry<T>, fail: Fail): CacheLife | undefined {
    if (!getMaxAge) return fill.life
    let maxAge: unknown
    try {
      maxAge = getMaxAge(entry)
    } catch (error) {
      fail(error)
      return fill.life
    }
    if (typeof maxAge !== "number" || !Number.isFinite(maxAge) || maxAge <= 0) return fill.life
    return fill.life && fill.life[0] <= maxAge ? fill.life : [maxAge, null, null]
  }

  /** The matching fills in progress store nothing from here on; waits for a write one of them already began, on Workers one of its own request. */
  async function detach(match: (key: string) => boolean): Promise<void> {
    const writes: Promise<unknown>[] = []
    const own = runsOf()
    for (const [flight, pause] of retryAt) if (match(pause.key)) retryAt.delete(flight)
    for (const run of inProgress) {
      if (!match(run.key)) continue
      inProgress.delete(run)
      run.detached = true
      if (run.flight !== undefined && run.runs?.get(run.flight) === run) run.runs.delete(run.flight)
      if (run.writing && own !== undefined && run.runs === own) writes.push(run.writing)
    }
    await Promise.all(writes)
  }

  /** What storage gets for `value`; `undefined` when `serialize` throws, which is a `cache` error and leaves the fill unstored. */
  function stash(value: T, fail: Fail): { value: unknown; serialized?: true } | undefined {
    if (!options.serialize) return { value }
    try {
      return { value: options.serialize(value), serialized: true }
    } catch (error) {
      fail(error)
      return undefined
    }
  }

  function refresh(
    s: Settled,
    key: string,
    flight: string,
    produce: Produce<T>,
    store: (value: T) => boolean,
    evict: boolean,
    fail: Fail,
    discard: (value: T) => void,
    known: string[],
    runs: Map<string, Run> | undefined,
    event: HamurEvent | undefined,
    waited = false,
    alone = false,
  ): Promise<Answered<T> | typeof SKIPPED> {
    const fill: CacheFill = {
      tags: new Map<string, TagVersions | undefined>(known.map((tag) => [tag, undefined])),
      start: sequence,
    }
    // A different definition can refresh this key while this fill is still running.
    // Keep its generation alive even on a cold miss, before a stored entry owns it.
    const pending = pendingKeys()
    pending?.add(key)
    const started = observed
    const run = { key, runs, fill, detached: [...expiring].some((match) => match(key)) } as Run
    const { maxResolveTime } = s
    const deadline = maxResolveTime === undefined ? undefined : new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    /** Whether the request that runs the fill left the caches since: the fill then neither writes nor removes the entry. */
    const skipped = () => {
      if (!skipsCaches(event)) return false
      fill.skipped = true
      return true
    }
    const work = async (): Promise<Answered<T> | typeof SKIPPED> => {
      const versioned = (): Promise<boolean> =>
        settle(fill).then(
          () => true,
          (error) => (fail(error), false),
        )
      const created = (): Promise<boolean> =>
        createCounters(fill).then(
          () => true,
          (error) => (fail(error), false),
        )
      const tagged = (): Promise<boolean> =>
        Promise.all(fill.reads ?? []).then(
          () => true,
          (error) => (fail(error), false),
        )
      let value: T
      let before: boolean
      let unstorable = false
      let written: Entry<T> | undefined
      const settleWrites = async () => {
        await lateWritesSettled()
        if (started !== memoryGeneration && expiredSince(key, started) && (await memoryTiers()).length)
          run.detached = true
      }
      const removed = async (): Promise<void> => {
        const change = beginChange((other) => other === key)
        run.writing = Promise.all(tiers().map((base) => useStorage(base).removeItem(key).catch(fail))).finally(() =>
          endChange(change),
        )
        await run.writing
      }
      /** The end of a fill `leaveCache` ran in: nothing is stored, and the entry it was to replace answers no one else. */
      const dropped = async (): Promise<typeof SKIPPED> => {
        await settleWrites()
        if (evict && !run.detached) await removed()
        return SKIPPED
      }
      try {
        before = await versioned()
        if (skipped()) return SKIPPED
        // the caller already has its 504
        deadline?.signal.throwIfAborted()
        value = await produce(deadline?.signal, fill, waited)
      } catch (error) {
        if (fill.left) return await dropped()
        throw error
      } finally {
        clearTimeout(timer)
        fill.ended = true
      }
      if (fill.left) {
        discard(value)
        return await dropped()
      }
      if (deadline?.signal.aborted) {
        discard(value)
        return { value, tags: [...fill.tags] }
      }
      if (skipped()) unstorable = true
      else if (!fill.noStore && store(value)) {
        const tags =
          before &&
          !fill.unstorable &&
          (await tagged()) &&
          (await versioned()) &&
          (await created()) &&
          !revalidatedDuring(fill)
            ? storedVersions(fill)
            : undefined
        // a back-fill of the entry this fill replaces must land first, or it would put the older copy back over the new one
        await settleWrites()
        if (!skipped() && tags && !run.detached) {
          const mtime = Date.now()
          const life = lifeOf(
            fill,
            { value, mtime, ...(tags.length ? { tags } : {}), ...(fill.life ? { life: fill.life } : {}) },
            fail,
          )
          if (life) fill.life = life
          written = { value, mtime, ...(tags.length ? { tags } : {}), ...(life ? { life } : {}) }
          const stored = stash(value, fail)
          // `getMaxAge` and `serialize` are the app's code, which may have called `bypassCache`
          if (!skipped() && stored) {
            const ttl = lifeTtl(s, life)
            const change = beginChange((other) => other === key)
            run.writing = Promise.all(
              tiers().map((base) =>
                write(base, key, { ...written!, value: stored.value }, ttl, stored.serialized).catch(fail),
              ),
            ).finally(() => endChange(change))
            await run.writing
          } else unstorable = true
        } else unstorable = true
      } else if (evict) {
        await settleWrites()
        if (!skipped() && !run.detached) await removed()
      }
      return {
        value,
        entry: written ?? { value, mtime: Date.now(), ...(fill.life ? { life: fill.life } : {}) },
        tags: [...fill.tags],
        ...(unstorable || fill.noStore ? { unstorable: true as const } : {}),
        ...(fill.noStore ? { noStore: true as const } : {}),
        ...(fill.life ? { life: fill.life } : {}),
      }
    }
    const launch = () => {
      // Only a revalidation during the actual fill can make its result obsolete.
      fill.start = sequence
      liveFills.add(fill)
      const expired =
        deadline &&
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            const error = createError({ status: 504, message: `Cache fill timed out after ${maxResolveTime! / 1000}s` })
            deadline.abort(error)
            reject(error)
          }, maxResolveTime)
        })
      const result = work()
      return expired ? Promise.race([result, expired]) : result
    }
    // A caller that needs the value must never wait for another response (or its own) to finish.
    const sent = !waited && kind === "handlers" && event && answerSent(event)
    const ready =
      sent &&
      new Promise<void>((start) => {
        run.start = start
        void sent.then(start)
      })
    run.call = (ready ? ready.then(launch) : launch())
      .then(
        (answered) => {
          retryAt.delete(flight)
          settleForks(fill)
          return answered
        },
        (error: unknown): typeof SKIPPED => {
          settleForks(fill, error)
          if (fill.left) return SKIPPED
          if (!skipped() && evict && !run.detached) {
            const now = Date.now()
            for (const [other, { until }] of retryAt) if (until <= now) retryAt.delete(other)
            retryAt.set(flight, { key, until: now + RETRY_AFTER })
          }
          throw error
        },
      )
      .finally(() => {
        pending?.drop(key)
        liveFills.delete(fill)
        inProgress.delete(run)
        if (runs?.get(flight) === run) runs.delete(flight)
      })
    inProgress.add(run)
    if (!alone && runs) {
      run.flight = flight
      runs.set(flight, run)
    }
    return run.call
  }

  async function lookup(
    parts: string[],
    produce: Produce<T>,
    waitUntil: (promise: Promise<unknown>) => void,
    fail: Fail,
    store: (value: T) => boolean,
    discard: (value: T) => void,
    span: RecordingSpan | undefined,
    hit: ((stale: boolean) => void) | undefined,
    known: string[],
    seed: Seed<T> | undefined,
    event: HamurEvent | undefined,
    lifetime: ReturnType<typeof fetchLifetime> | undefined,
  ): Promise<Answered<T> | typeof SKIPPED> {
    const requested = sequence
    const s = settings(lifetime)
    const key = await storageKey(parts)
    let pending
    while ((pending = recovery(key))) await pending
    const runs = runsOf()
    const flight = lifetime ? key + ":" + lifetime.id : key
    const running = runs?.get(flight)
    const joinable = () => {
      const run = runs?.get(flight)
      if (!run || !revalidatedDuring(run.fill, requested)) return run
      run.detached = true
      runs?.delete(flight)
      return undefined
    }
    let found: Found | undefined
    const watcher = watch(key, (fixed?.length ?? 0) > 1 || s.staleIfError !== undefined)
    try {
      found = await read(key, fail)
    } finally {
      // with staleIfError the read entry may answer a failed fill, unless a change of its key began since
      if (!found?.tier && !(found && s.staleIfError !== undefined)) watcher.end()
    }
    /** An entry a later tier answers with is written back to the earlier ones; one that misses is left to the fill. */
    const served = () => {
      if (found?.tier) waitUntil(backfill(s, key, found, watcher, fail))
      else watcher.end()
    }
    const answer = (entry: Entry<T>) => ({
      value: entry.value,
      entry,
      tags: (entry.tags ?? []).map(([tag, expire, stale]): [string, TagVersions] => [tag, [expire, stale]]),
      ...(entry.life ? { life: entry.life } : {}),
    })
    const stale = (entry: Entry<T>): Answered<T> => {
      span?.setAttributes({ "hamur.cache.hit": true, "hamur.cache.stale": true, "hamur.cache.status": "STALE" })
      hit?.(true)
      return { ...answer(entry), status: "STALE" }
    }
    /** The entry past its stale window that `staleIfError` still serves when the fill fails. */
    let rescue: Entry<T> | undefined
    const planting = seed && !found && !skipsCaches(event)
    const entry = found?.entry ?? (planting ? await planted(s, key, seed, known, fail, event) : undefined)
    const state = entry && !skipsCaches(event) ? await tagState(entry.tags, fail) : undefined
    if (skipsCaches(event)) {
      watcher.end()
      return SKIPPED
    }
    if (entry) {
      const age = Date.now() - entry.mtime
      const maxAge = entry.life?.[0] ?? s.maxAge
      const until = servedFor(s, entry.life)
      if (state === "fresh" && !entry.expired && age < maxAge * 1000) {
        span?.setAttributes({ "hamur.cache.hit": true, "hamur.cache.stale": false, "hamur.cache.status": "HIT" })
        hit?.(false)
        served()
        return { ...answer(entry), status: "HIT" }
      }
      if (state === "stale" || (state === "fresh" && s.swr && (until === undefined || age < until * 1000))) {
        served()
        // a refresh that ran when this entry was read and has ended since already stored or dropped the entry, unless it was detached
        if (runs?.has(flight) || ((!running || running.detached) && !backingOff(flight))) {
          const call =
            joinable()?.call ?? refresh(s, key, flight, produce, store, true, fail, discard, known, runs, event)
          waitUntil(
            call.then((filled) => void (filled !== SKIPPED && discard(filled.value))).catch(reportOnce(call, fail)),
          )
        }
        return stale(entry)
      }
      if (
        found?.entry === entry &&
        s.staleIfError !== undefined &&
        state === "fresh" &&
        until !== undefined &&
        age < (until + s.staleIfError) * 1000
      )
        rescue = entry
    }
    // A previous failure may let this read serve stale without starting a fill.
    if (rescue) {
      while ((pending = recovery(key))) await pending
      if (watcher.moved()) rescue = undefined
    }
    if (!rescue) watcher.end()
    else if (!runs?.has(flight) && backingOff(flight)) {
      watcher.end()
      return { ...stale(rescue), rescued: true }
    }
    span?.setAttributes({ "hamur.cache.hit": false, "hamur.cache.stale": false, "hamur.cache.status": "MISS" })
    const fillOwn = (alone: boolean) =>
      refresh(s, key, flight, produce, store, entry !== undefined, fail, discard, known, runs, event, true, alone)
    let joined = joinable()
    let call = joined?.call ?? fillOwn(false)
    // What a checked or skipped fill gave, its error too, is the answer of the caller that ran it
    while (joined) {
      joined.start?.()
      await joined.call.catch(() => {})
      if (skipsCaches(event)) {
        watcher.end()
        return SKIPPED
      }
      if (revalidatedDuring(joined.fill, requested)) {
        watcher.end()
        return lookup(parts, produce, waitUntil, fail, store, discard, span, hit, known, seed, event, lifetime)
      }
      const { checked, skipped, left } = joined.fill
      if (left) {
        watcher.end()
        return SKIPPED
      }
      if (!checked && !skipped) break
      joined = checked ? undefined : joinable()
      call = joined?.call ?? fillOwn(checked === true)
    }
    try {
      const filled = await call
      return filled === SKIPPED ? filled : { ...filled, status: "MISS", ...(joined ? {} : { own: true as const }) }
    } catch (error) {
      // an invalidate, expire or newer write of the key since the read means the entry may no longer be served, and a request that left the caches gets none
      if (!rescue || watcher.moved() || skipsCaches(event)) throw error
      // a revalidateTag during the fill moves no key, only the tag's version
      if ((await tagState(rescue.tags, fail)) === "expired") throw error
      while ((pending = recovery(key))) await pending
      if (watcher.moved() || skipsCaches(event)) throw error
      reportOnce(call, fail)(error)
      return { ...stale(rescue), rescued: true }
    } finally {
      watcher.end()
    }
  }

  /**
   * A `cache <name>` span while the request running now is sampled; the answer's tags join the fill it was read in. `SKIPPED` when
   * `event`, the request that asks (default the one running now), left the caches before its answer or its fill began.
   */
  async function get(
    parts: string[],
    produce: Produce<T>,
    waitUntil: (promise: Promise<unknown>) => void,
    fail: Fail,
    store: (value: T) => boolean = () => true,
    discard: (value: T) => void = () => {},
    hit?: (stale: boolean) => void,
    known: string[] = [],
    onAnswer?: (
      life: CacheLife | undefined,
      tags: string[],
      status: "HIT" | "STALE" | "MISS",
      entry: Entry<T> | undefined,
      rescued: boolean,
      joinedNoStore: boolean,
    ) => void,
    seed?: Seed<T>,
    event?: HamurEvent,
    lifetime?: ReturnType<typeof fetchLifetime>,
  ): Promise<T | typeof SKIPPED> {
    const outer = outerFill()
    const trace = activeTrace()
    const answered = !trace?.span
      ? await lookup(parts, produce, waitUntil, fail, store, discard, undefined, hit, known, seed, event, lifetime)
      : await inSpan(trace, `cache ${name}`, { "hamur.cache.name": name }, (span) =>
          lookup(parts, produce, waitUntil, fail, store, discard, span, hit, known, seed, event, lifetime),
        )
    if (answered === SKIPPED || (!answered.own && skipsCaches(event))) return SKIPPED
    join(outer, answered)
    onAnswer?.(
      answered.life,
      answered.tags.map(([tag]) => tag),
      answered.status ?? "MISS",
      answered.entry,
      answered.rescued === true,
      answered.noStore === true && !answered.own,
    )
    return answered.value
  }

  /** The storage key of `parts`, and with `prefix` whether it names every entry below it (a handler's `varies` variants). */
  const named = async (parts: string[], prefix: boolean) => {
    const key = await storageKey(parts)
    return { key, match: prefix ? (other: string) => other.startsWith(`${key}:`) : (other: string) => other === key }
  }

  /** The tiers of this cache whose mount is a `memory` one. */
  async function memoryTiers(): Promise<string[]> {
    const names = tiers()
    const memory = await Promise.all(names.map(inMemory))
    return names.filter((_, i) => memory[i])
  }

  /** Marks the named entries `expired`, keeping their values and lifetimes. */
  async function expire(parts: string[], prefix: boolean): Promise<void> {
    const s = settings()
    const { key, match } = await named(parts, prefix)
    expiring.add(match)
    const change = beginChange(match)
    try {
      await lateWritesSettled()
      await detach(match)
      await everyTier(async (storage, base) => {
        const keys = prefix ? await storage.getKeys(key) : [key]
        await Promise.all(
          keys.map(async (item) => {
            const seen = generation
            const open = [...removals].filter((removal) => !removal.done)
            const record = canUseRecords() ? memoryResponse(base, item, storage) : undefined
            const entry = record ?? (await storage.getItem(item))
            if (typeof entry !== "object" || entry === null || !Object.hasOwn(entry, "value")) return
            const { life } = entry as Entry<unknown>
            const ttl = lifeTtl(s, storedLife(life) ? life : undefined)
            // no await between this check and the write, so a removal that began after the read always wins
            if (
              [...removals].some(
                (removal) => removal.match(item) && (removal.generation > seen || open.includes(removal)),
              )
            )
              return
            const lifetime = ttl === undefined ? undefined : { ttl }
            const writing = record && writeMemoryResponse(base, item, { ...record, expired: true }, lifetime)
            await lateWrite(writing ?? storage.setItem(item, { ...entry, expired: true }, lifetime))
          }),
        )
      })
    } finally {
      endChange(change)
      expiring.delete(match)
      if (!expiring.size) for (const removal of removals) if (removal.done) removals.delete(removal)
    }
    await broadcast("expire", [await cacheId(), parts, prefix], async () => (await memoryTiers()).length > 0)
  }

  return {
    get,
    settings,
    tiers,
    tags: tagsOf,
    key: storageKey,
    expire,
    memoryTiers,
    /** How many changes a back-fill may still compare against; read by tests. */
    trackedChanges: () => changes.size,
    /** How many keys the pause after a failed refresh holds; read by tests. */
    pausedKeys: () => retryAt.size,
    remove: async (parts: string[]) => {
      const { key, match } = await named(parts, false)
      await removing(match, () => everyTier((storage) => storage.removeItem(key)))
    },
    clear: async (parts: string[], only?: string[]) => {
      const { key, match } = await named(parts, true)
      await removing(match, () => everyTier((storage) => storage.clear(key), only))
    },
  }
}

const always = (_value: unknown): _value is never => true

/** What a cached function adds to its call. */
interface CachedFunctionMethods<Args extends unknown[]> {
  /** Removes the entry of those arguments; a fill of it in progress is not stored. */
  invalidate(...args: Args): Promise<void>
  /** Marks the entry of those arguments expired: the next call gets its value as stale and refreshes it (a miss without `swr`). */
  expire(...args: Args): Promise<void>
  /** The storage key of those arguments' entry. */
  resolveKeys(...args: Args): Promise<string[]>
}

/** What a cached handler adds to its event handler; `input` is a `Request` or an absolute URL. */
interface CachedHandlerMethods {
  /** Removes the `GET` and `HEAD` entries of the URL, every `varies` variant included; a fill of one in progress is not stored. */
  invalidate(input: Request | string): Promise<void>
  /** Marks those entries expired: the next request gets the stored answer as stale and refreshes it (a miss without `swr`). */
  expire(input: Request | string): Promise<void>
  /** The storage key prefixes of the URL's `GET` and `HEAD` entries; each `varies` variant is a key below one. */
  resolveKeys(input: Request | string): Promise<string[]>
}

/** Caches `fn`'s return value in storage by its arguments; `invalidate(...args)` drops the entry of those arguments. */
export function defineCachedFunction<Args extends unknown[], R>(
  fn: (...args: Args) => R | Promise<R>,
  options: CachedFunctionOptions<Args, R>,
): ((...args: Args) => Promise<R>) & CachedFunctionMethods<Args> {
  const cache = createCache<R>(
    "functions",
    fn,
    options as CachedFunctionOptions<never, R>,
    always as (value: unknown) => value is R,
  )
  const hooks = cacheHooks(options, "defineCachedFunction", ["transform", "serialize", "deserialize"])
  const { transform } = options
  const getKey = options.getKey ?? ((...args: Args) => stringify(args, "args"))
  const cached = async (...args: Args) => {
    const event = args.find(isEvent)
    if (skipsCaches(event) || (await hooks.bypass(args))) return fn(...args)
    const current = requestStore()?.event
    const holder = event ?? current
    const waitUntil = holder ? (promise: Promise<unknown>) => holder.waitUntil(promise) : () => {}
    const run = async (signal?: AbortSignal, fill?: CacheFill) =>
      current ? withEvent(cacheFork(current, [], signal, fill), () => fn(...args)) : fn(...args)
    const produce = async (signal?: AbortSignal, fill?: CacheFill) => {
      if (!event || !fill || (current && callerChain(current).includes(event))) return run(signal, fill)
      const fills = (eventInternals(event).givenFills ??= new Set())
      fills.add(fill)
      try {
        return await run(signal, fill)
      } finally {
        fills.delete(fill)
      }
    }
    const key = await getKey(...args)
    const invalidated = await hooks.invalidate(args)
    const tags = await cache.tags(args)
    if (skipsCaches(event)) return fn(...args)
    if (invalidated) await cache.remove([key])
    const answer: { entry?: CacheEntry<R>; status?: "hit" | "stale" | "miss" } = {}
    const value = await cache.get(
      [key],
      produce,
      waitUntil,
      failOf(event),
      undefined,
      undefined,
      undefined,
      tags,
      (_life, _tags, status, entry, _rescued, joinedNoStore) => {
        if (joinedNoStore && holder) markNoStore(holder)
        if (transform)
          Object.assign(answer, {
            entry,
            status: status === "HIT" ? "hit" : status === "STALE" ? "stale" : "miss",
          })
      },
      undefined,
      event,
    )
    if (value === SKIPPED) return fn(...args)
    return transform && answer.entry && answer.status ? transform(answer.entry, { status: answer.status }) : value
  }
  return Object.assign(cached, {
    invalidate: async (...args: Args) => cache.remove([await getKey(...args)]),
    expire: async (...args: Args) => cache.expire([await getKey(...args)], false),
    resolveKeys: async (...args: Args) => [await cache.key([await getKey(...args)])],
  })
}

export function isCachedResponse(value: unknown): value is CachedResponse {
  if (typeof value !== "object" || value === null) return false
  const { status, statusText, headers, body } = value as CachedResponse
  return (
    Number.isInteger(status) &&
    typeof statusText === "string" &&
    body instanceof Uint8Array &&
    Array.isArray(headers) &&
    headers.every(
      (pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && typeof pair[1] === "string",
    )
  )
}

export function pendingCacheWrites(fork: HamurEvent): Promise<SessionHeader[]> | undefined {
  if (!hasSignedCookies(fork) && !hasSessionWrites(fork)) return
  return flushSignedCookies(fork).then(async (cookies) => [...cookies, ...(await flushSessions(fork))])
}

/** Whether a cache keyed by the `varies` headers may store the answer `fork` made: that of a route rule, of `cachedHandler` and of a `GET` handler. */
export function cacheable(
  { status, headers }: Pick<Response, "status" | "headers">,
  varies: string[],
  fork: HamurEvent,
): boolean {
  if (status < 200 || status > 299 || status === 206) return false
  if (headers.has("set-cookie") || sessionHeaderUse(fork).sent.length) return false
  if (/^\s*text\/event-stream/i.test(headers.get("content-type") ?? "")) return false
  const vary = (headers.get("vary") ?? "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)
  if (vary.some((name) => name === "*" || !varies.includes(name))) return false
  return !/(^|[\s,])(no-store|no-cache|private)([\s,=]|$)/i.test(headers.get("cache-control") ?? "")
}

const FORWARDED = ["x-forwarded-host", "x-forwarded-proto"]

/**
 * The event's url, params and runtime on a request that carries only the `varies` headers and no client address, with
 * an empty `context`: what the fork renders is served to every visitor, so it never sees what middleware put there for this one. Only
 * `cacheVariant` stays: it is part of the key, so every visitor of the entry shares it.
 */
export function cacheFork(
  event: HamurEvent,
  varies: string[],
  signal?: AbortSignal,
  fill?: CacheFill,
  method = event.method,
  allow?: KeyAllow,
): HamurEvent {
  const state = eventInternals(event)
  const headers = new Headers()
  for (const name of state.settings.trustProxy ? [...varies, ...FORWARDED] : varies) {
    const value = requestHeaders(inputOf(event)).get(name)
    if (value !== null) headers.set(name, value)
  }
  if (allow?.cookies) {
    const cookie = allowedCookieHeader(requestHeaders(inputOf(event)).get("cookie"), allow.cookies)
    if (cookie) headers.set("cookie", cookie)
  }
  let url = event.url
  const requestUrl = new URL(inputOf(event).url)
  if (allow?.query) {
    url = new URL(event.url)
    url.search = allowedSearch(event.url.search, allow.query)
    requestUrl.search = allowedSearch(requestUrl.search, allow.query)
  }
  const fork: HamurEvent = {
    request: new Request(requestUrl, { method, headers, signal }),
    url,
    method,
    params: event.params,
    context: {},
    response: { status: 200, headers: new Headers() },
    waitUntil: (promise) => event.waitUntil(promise),
    runtime: event.runtime,
    get log() {
      return event.log
    },
  }
  Object.assign(eventInternals(fork), {
    settings: { ...state.settings, requestIP: undefined, originAllow: undefined },
    maxBodySize: state.maxBodySize,
    stage: eventStage(event),
    trace: state.trace,
    timing: state.timing,
    routeRule: state.routeRule,
    tenant: state.tenant,
    admittedHost: state.admittedHost,
    ownOrigin: state.ownOrigin,
    platformWaitUntil: state.platformWaitUntil,
    unownedHost: unownedRequestHost(event),
    client: state.client === undefined ? event : state.client,
    tenantResolver: state.tenantResolver,
    cacheFork: true,
    cacheFill: fill,
  })
  if (isDev && state.cachePattern !== undefined)
    watchForkReads(fork, {
      pattern: state.cachePattern,
      varies,
      cookies: allow?.cookies ?? [],
      trustProxy: state.settings.trustProxy,
    })
  const variant = cacheVariantOf(event.context)
  if (variant !== undefined) fork.context.cacheVariant = variant
  linkRequest(fork.request, event)
  inheritTaints(event.context, fork.context)
  return fork
}

/** True for an event made by `cacheFork`: a route-rule cache, a cached `GET` handler or a `defineCachedFunction` getter runs on it. */
export function isCacheFork(event: HamurEvent): boolean {
  return eventInternals(event).cacheFork === true
}

const isLive = (value: Produced): value is LiveResponse => "live" in value

/** The body's bytes; at the fill's deadline the body is cancelled, so a stream that never closes is not left open. */
export async function bodyBytes(response: Response, signal?: AbortSignal): Promise<Uint8Array> {
  if (!signal || !response.body) return new Uint8Array(await response.arrayBuffer())
  const reader = response.body.getReader()
  const cancel = () => void reader.cancel(signal.reason).catch(() => {})
  if (signal.aborted) cancel()
  else signal.addEventListener("abort", cancel, { once: true })
  const chunks: Uint8Array[] = []
  try {
    for (let read = await reader.read(); !read.done; read = await reader.read()) chunks.push(read.value)
  } finally {
    signal.removeEventListener("abort", cancel)
  }
  const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.byteLength, 0))
  let offset = 0
  for (const chunk of chunks) bytes.set(chunk, (offset += chunk.byteLength) - chunk.byteLength)
  return bytes
}

/** A `content-length` that is a plain non-negative integer, else `undefined`. */
export function declaredLength(response: Response): number | undefined {
  const text = response.headers.get("content-length")?.trim()
  return text !== undefined && /^\d+$/.test(text) ? Number(text) : undefined
}

/**
 * The body's bytes, or, once more than `limit` bytes are read, the response again with the bytes read so far followed by the rest of
 * the stream; the fill's deadline cancels the read as in `bodyBytes`.
 */
export async function cappedBody(
  response: Response,
  limit: number,
  signal?: AbortSignal,
): Promise<Uint8Array | Response> {
  if (!response.body) return new Uint8Array()
  const reader = response.body.getReader()
  const cancel = () => void reader.cancel(signal?.reason).catch(() => {})
  if (signal?.aborted) cancel()
  else signal?.addEventListener("abort", cancel, { once: true })
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (let read = await reader.read(); !read.done; read = await reader.read()) {
      chunks.push(read.value)
      size += read.value.byteLength
      if (size > limit) {
        signal?.removeEventListener("abort", cancel)
        const rest = new ReadableStream<Uint8Array>({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk)
          },
          async pull(controller) {
            const next = await reader.read()
            if (next.done) controller.close()
            else controller.enqueue(next.value)
          },
          cancel: (reason) => reader.cancel(reason),
        })
        const live = new Response(rest, response)
        return isStreamBody(response) ? markStreamBody(live) : live
      }
    }
  } finally {
    signal?.removeEventListener("abort", cancel)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) bytes.set(chunk, (offset += chunk.byteLength) - chunk.byteLength)
  return bytes
}

/** The cap on one entry's body: `set`, else `server.cache.defaults.maxEntrySize`, else half the smallest `memory` tier's `maxBytes`. */
export async function entryLimit(bases: string[], set: number | undefined, owner: string): Promise<number | undefined> {
  const value = set ?? cacheConfig.defaults.maxEntrySize
  if (value !== undefined) return entrySize(value, owner)
  const caps = (await Promise.all(bases.map(memoryMountHalfCap))).filter((cap) => cap !== undefined)
  return caps.length ? Math.min(...caps) : undefined
}

/**
 * `streamFill`: `stream` gives each chunk of `body` as it is read, and the chunks are kept for the entry while `stream` is read or
 * not; `stored` is the whole body, or `undefined` once the body errors, passes `limit` or the fill's deadline aborts, after which the body
 * is read only as fast as `stream` is, and cancelled once `stream` is.
 */
function teeFill(
  body: ReadableStream<Uint8Array>,
  limit: number | undefined,
  signal?: AbortSignal,
): { stream: ReadableStream<Uint8Array>; stored: Promise<Uint8Array | undefined> } {
  const reader = body.getReader()
  let chunks: Uint8Array[] | undefined = []
  let size = 0
  let open = true
  let reason: unknown
  let wake: (() => void) | undefined
  let settle!: (bytes: Uint8Array | undefined) => void
  const stored = new Promise<Uint8Array | undefined>((resolve) => (settle = resolve))
  // a source that never sends again would hold the loop in `reader.read()`, so the cancel cannot wait for it
  const release = () => void reader.cancel(reason).catch(() => {})
  const stop = () => {
    chunks = undefined
    settle(undefined)
    if (!open) release()
  }
  const ready = () => {
    wake?.()
    wake = undefined
  }
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => void (controller = c),
    pull: ready,
    cancel: (cause) => {
      open = false
      reason = cause
      if (!chunks) release()
      ready()
    },
  })
  if (signal?.aborted) stop()
  else signal?.addEventListener("abort", stop, { once: true })
  void (async () => {
    try {
      for (;;) {
        if (!chunks) {
          if (!open) return void (await reader.cancel(reason))
          if ((controller.desiredSize ?? 0) <= 0) {
            await new Promise<void>((resolve) => (wake = resolve))
            continue
          }
        }
        const next = await reader.read()
        if (next.done) break
        if (open) controller.enqueue(next.value)
        if (chunks) {
          chunks.push(next.value)
          size += next.value.byteLength
          if (limit !== undefined && size > limit) stop()
        }
      }
      if (open) controller.close()
      if (chunks) {
        const bytes = new Uint8Array(size)
        let offset = 0
        for (const chunk of chunks) bytes.set(chunk, (offset += chunk.byteLength) - chunk.byteLength)
        settle(bytes)
      }
    } catch (error) {
      stop()
      if (open) controller.error(error)
    } finally {
      signal?.removeEventListener("abort", stop)
    }
  })()
  return { stream, stored }
}

/** `streamFill`: gives the request that started a fill its streaming answer, with the fill it runs on. */
type HandOver = (response: Response, fill: CacheFill | undefined) => void

/** A `HEAD` answer has no body, so it is kept under its own key and never served to a `GET`. */
const methodKey = (key: string, method: string) => (method === "HEAD" ? `HEAD:${key}` : key)

const answered = new WeakSet<HamurEvent>()
const sendControls = new WeakMap<HamurEvent, CacheSettings & { maxAge: number; varies?: string[] }>()

/** The settings of the `sendCacheControl` handler that answered this event, `undefined` when none did. */
export function answerSendControl(
  event: HamurEvent,
): (CacheSettings & { maxAge: number; varies?: string[] }) | undefined {
  return sendControls.get(event)
}
const lives = new WeakMap<HamurEvent, CacheLife>()

const rescuedEvents = new WeakSet<HamurEvent>()

/** True when `staleIfError` answered this event with an entry past its stale window, which is sent with no fresh lifetime. */
export function answerRescued(event: HamurEvent): boolean {
  return rescuedEvents.has(event)
}

/** The lifetime `cacheLife` set for the entry that answered this event, `undefined` when none did. */
export function answerLife(event: HamurEvent): CacheLife | undefined {
  return lives.get(event)
}

const answerTagLists = new WeakMap<HamurEvent, string[]>()

/** The tags of the entry that answered this event, `undefined` when no cache entry did. */
export function answerTags(event: HamurEvent): string[] | undefined {
  return answerTagLists.get(event)
}

/** Called when a cache entry or a fresh fill answers `event`, with that entry's tags. */
export function setAnswerTags(event: HamurEvent, tags: string[]): void {
  answerTagLists.set(event, tags)
}

/** True when a cached handler's own `GET`/`HEAD` path answered this event, so the answer ran on a cache fork. */
export function answeredByCache(event: HamurEvent): boolean {
  return answered.has(event)
}

/** The request's pathname below `app.baseURL`. */
export function appPath(event: HamurEvent): string {
  return stripBase(event.url.pathname, eventInternals(event).settings.baseURL ?? "/") ?? event.url.pathname
}

/**
 * The route-rule caches. Caches a `GET`/`HEAD` handler's response (status, headers, body) in storage; other methods and `Range`
 * requests run as is. `implicit` gives the implicit tags of its entries: pages add `route:` and `layout:` to `path:`.
 * `seed` gives the entry of a miss that has one stored by the build; `provider` is `cache:pages` for pages, server-only
 * components and server islands.
 */
export function cachedHandler<T>(
  input: HandlerFunction<T> | HandlerObject<T>,
  options: CachedHandlerOptions,
  implicit: (fork: HamurEvent) => string[] = (fork) => implicitTags(appPath(fork)),
  seed?: (fork: HamurEvent) => Promise<CacheSeed | undefined>,
  provider: CacheProvider = "cache:handlers",
  pageKey?: (event: HamurEvent) => Promise<string>,
): EventHandler<T> & CachedHandlerMethods {
  const inner = toEventHandler(typeof input === "function" ? input : eventHandler(input), "defineCachedHandler")
  const send = options.sendCacheControl
  if (send !== undefined && typeof send !== "boolean")
    throw new DiagnosticError(HAMUR_E2401, {
      option: "sendCacheControl",
      got: typeof send === "string" ? JSON.stringify(send) : String(send),
    })
  const cache = createCache<Produced>(
    "handlers",
    inner.handler,
    options as CacheOptions<never, Produced>,
    isCachedResponse,
    undefined,
    undefined,
    provider,
  )
  const hooks = cacheHooks(options, "defineCachedHandler", ["shouldCache"])
  const varies = (options.varies ?? []).map((name) => name.toLowerCase()).sort()
  const allow = keyAllow(options, "defineCachedHandler")
  const storable = allow?.cookies ? [...varies, "cookie"] : varies
  const owners = new WeakMap<LiveResponse, HamurEvent>()
  if (options.maxEntrySize !== undefined) entrySize(options.maxEntrySize, "defineCachedHandler")
  const { streamFill } = options
  if (streamFill !== undefined && typeof streamFill !== "boolean")
    throw new DiagnosticError(HAMUR_E2401, { option: "streamFill", got: shown(streamFill) })

  /** `shouldCache` on a copy of the response, so the hook may read its body; a throw or a non-boolean is a `cache` error and counts as `false`. */
  async function shouldCache(response: Response, event: HamurEvent): Promise<boolean> {
    const hook = options.shouldCache
    if (!hook) return true
    const probe = response.clone()
    try {
      const answer: unknown = await Reflect.apply(hook, undefined, [probe, event])
      if (typeof answer !== "boolean")
        throw new DiagnosticError(HAMUR_E2399, {
          owner: "defineCachedHandler",
          hook: "shouldCache",
          got: shown(answer),
        })
      return answer
    } catch (error) {
      failOf(event)(error)
      return false
    } finally {
      probe.body?.cancel().catch(() => {})
    }
  }

  async function produce(
    event: HamurEvent,
    signal?: AbortSignal,
    fill?: CacheFill,
    handOver?: HandOver,
  ): Promise<Produced> {
    const fork = cacheFork(event, varies, signal, fill, "GET", allow)
    let response = toResponse(await withEvent(fork, () => inner.handler(fork)), fork)
    const writes = pendingCacheWrites(fork)
    if (writes) {
      try {
        response = withSessionHeaders(response, await writes)
      } catch (error) {
        void response.body?.cancel().catch(() => {})
        throw error
      }
    }
    adoptSessionHeaderUse(event, fork)
    if (fill?.noStore) markNoStore(event)
    if (
      fill?.noStore ||
      !cacheable(response, storable, fork) ||
      !(await shouldCache(response, event)) ||
      skipsCaches(event)
    ) {
      const live: LiveResponse = { live: response }
      owners.set(live, event)
      return live
    }
    const limit = await entryLimit(cache.tiers(), options.maxEntrySize, "defineCachedHandler")
    const declared = declaredLength(response)
    let read: Uint8Array | Response
    if (limit !== undefined && declared !== undefined && declared > limit) read = response
    else if (handOver && response.body && !isBufferedBody(response) && (signal?.aborted || fill?.left)) {
      void response.body.cancel(signal?.reason).catch(() => {})
      read = new Response(null)
    } else if (handOver && response.body && !isBufferedBody(response)) {
      const { stream, stored } = teeFill(response.body, limit, signal)
      const streamed = new Response(stream, response)
      if (fill) fill.begun = true
      handOver(isStreamBody(response) ? markStreamBody(streamed) : streamed, fill)
      // the owner already has the stream, so the waiters' live answer is only a marker that they run the handler themselves
      read = (await stored) ?? new Response(null)
    } else read = limit === undefined ? await bodyBytes(response, signal) : await cappedBody(response, limit, signal)
    if (read instanceof Response) {
      const live: LiveResponse = { live: read }
      owners.set(live, event)
      return live
    }
    const bytes = read
    return {
      status: response.status,
      statusText: response.statusText,
      headers: await withValidators([...response.headers], bytes, Date.now()),
      body: event.method === "HEAD" ? new Uint8Array() : bytes,
    }
  }

  // A page key only reads the site, URL and rewrite. Always isolate application callbacks and filtered inputs.
  const plainPage = pageKey && !allow && !storable.length && !seed && typeof options.tags !== "function"
  const keyEvent = (event: HamurEvent) =>
    plainPage && !eventInternals(event).settings.trustProxy && !isCacheFork(event) && !isPrerender(inputOf(event))
      ? event
      : cacheFork(event, varies, undefined, undefined, undefined, allow)

  async function keyOf(fork: HamurEvent): Promise<string> {
    if (pageKey) return pageKey(fork)
    return options.getKey ? options.getKey(fork) : `${cacheSite(fork)}${fork.url.pathname}${fork.url.search}`
  }

  /** The tenants of the app whose request this handler served last, `null` for a request no app handler served. */
  let servedTenants: TenantResolver | null | undefined

  async function uncached(event: HamurEvent): Promise<Response> {
    return withCacheStatus(
      toResponse(await inner.handler(event), event),
      statusHeaderName(options.statusHeader),
      "BYPASS",
    )
  }

  async function handler(event: HamurEvent): Promise<Response> {
    servedTenants = eventInternals(event).tenantResolver ?? null
    if (event.method !== "GET" && event.method !== "HEAD") return toResponse(await inner.handler(event), event)
    if (requestHeaders(inputOf(event)).has("range") || skipsCaches(event) || (await hooks.bypass([event])))
      return uncached(event)
    const response = await cached(event, await hooks.invalidate([event]))
    if (!response) return uncached(event)
    answered.add(event)
    ask(event, "cdn cache control")
    if (send) {
      const found = cacheSettings(options)
      sendControls.set(event, {
        ...found,
        maxAge: found.maxAge ?? 1,
        ...(options.varies?.length || allow?.cookies
          ? { varies: [...(options.varies ?? []), ...(allow?.cookies ? ["Cookie"] : [])] }
          : {}),
      })
    }
    return response
  }

  /** `undefined` when `bypassCache` took the request out of the cache before its answer was found or its fill began, or `leaveCache` out of its fill. */
  async function cached(event: HamurEvent, invalidated: boolean): Promise<Response | undefined> {
    const fork = keyEvent(event)
    const variant =
      storable.map((name) => `\n${name}: ${fork.request.headers.get(name) ?? ""}`).join("") + variantKey(fork.context)
    let entryTags: string[] = []
    let status: CacheStatus = "MISS"
    const header = statusHeaderName(options.statusHeader)
    const answer = (response: Response, answeredStatus: CacheStatus) => {
      noteCacheState(inputOf(event), answeredStatus === "MISS" ? "miss" : answeredStatus === "STALE" ? "stale" : "hit")
      return withCacheStatus(response, header, answeredStatus)
    }
    const parts = [methodKey(await keyOf(fork), event.method), variant]
    const tags = [...(await cache.tags([fork])), ...implicit(fork)]
    if (skipsCaches(event)) return undefined
    if (invalidated) await cache.remove(parts)
    let handOver: HandOver | undefined
    let handed = false
    const streamed =
      streamFill && event.method === "GET"
        ? new Promise<{ response: Response; fill: CacheFill | undefined }>(
            (resolve) => (handOver = (response, fill) => resolve({ response, fill })),
          )
        : undefined
    const filled = cache.get(
      parts,
      (signal, fill, waited) => produce(event, signal, fill, waited ? handOver : undefined),
      (promise) => event.waitUntil(promise),
      failOf(event),
      (value) => !isLive(value),
      (value) => void (isLive(value) && value.live.body?.cancel().catch(failOf(event))),
      eventInternals(event).timing && ((stale) => addServerTiming(event, "cache", undefined, stale ? "stale" : "hit")),
      tags,
      (life, found, answeredStatus, _entry, rescued) => {
        if (handed) return
        if (life) lives.set(event, life)
        else lives.delete(event)
        if (rescued) rescuedEvents.add(event)
        else rescuedEvents.delete(event)
        entryTags = found
        status = answeredStatus
      },
      seed &&
        (async () => {
          const found = await seed(fork)
          return (
            found && {
              value: {
                status: found.status,
                statusText: "",
                headers: await withValidators(found.headers, found.body, found.mtime),
                body: event.method === "HEAD" ? new Uint8Array() : found.body,
              },
              mtime: found.mtime,
              ...(found.tags ? { tags: found.tags } : {}),
            }
          )
        }),
      event,
    )
    let value: Produced | typeof SKIPPED
    if (streamed) {
      const first = await Promise.race([
        filled.then((found): { found: Produced | typeof SKIPPED } => ({ found })),
        streamed,
      ])
      if (!("found" in first)) {
        handed = true
        // the rest of the body and the write go on after the answer; a fill error then reaches only the requests that waited for it
        event.waitUntil(filled.catch(() => {}))
        if (first.fill?.life) lives.set(event, first.fill.life)
        else lives.delete(event)
        setAnswerTags(event, first.fill ? [...first.fill.tags.keys()] : [])
        return answer(first.response, "MISS")
      }
      value = first.found
    } else value = await filled
    if (value === SKIPPED) return undefined
    if (isLive(value)) {
      status = "MISS"
      if (owners.get(value) === event) return answer(value.live, status)
      value = await produce(event)
      if (skipsCaches(event)) {
        if (isLive(value)) void value.live.body?.cancel().catch(failOf(event))
        return undefined
      }
      if (isLive(value)) return answer(value.live, status)
    }
    setAnswerTags(event, entryTags)
    let headers = value.headers
    if (event.method === "GET" && value.status === 200 && !headers.some(([name]) => name.toLowerCase() === "etag"))
      headers = [...headers, ["etag", await bodyETag(value.body)]]
    if (value.status === 200) {
      const request = requestHeaders(inputOf(event))
      if (request.has("if-none-match") || request.has("if-modified-since")) {
        const validators = new Headers(headers)
        if (validatorsMatch(request, validators)) return answer(notModifiedResponse(validators, event), "REVALIDATED")
      }
    }
    const init = { status: value.status, statusText: value.statusText, headers }
    if (event.method === "HEAD" || NULL_BODY_STATUS.has(value.status)) return answer(new Response(null, init), status)
    return answer(holdBody(markReadyBody(new Response(value.body as BodyInit, init)), value.body), status)
  }

  /** The base keys of `input`'s `GET` and `HEAD` entries, with the tenants of `app`, else of the app whose request this handler served, else `runningAppTenants`. */
  async function baseKeys(input: Request | string, app?: TenantResolver): Promise<string[]> {
    const request = typeof input === "string" ? new Request(input) : input
    const event = createEvent(request)
    await resolveKeyTenant(app ?? (servedTenants === undefined ? runningAppTenants() : servedTenants), event)
    const key = await keyOf(keyEvent(event))
    return [key, methodKey(key, "HEAD")]
  }

  async function invalidate(input: Request | string): Promise<void> {
    await Promise.all((await baseKeys(input)).map((key) => cache.clear([key])))
  }

  /** `invalidate` for the route rules: true when a tier is a `memory` mount; `remote` clears those tiers only. */
  async function invalidateRoute(input: string, remote: boolean, app?: TenantResolver): Promise<boolean> {
    const memory = remote || cacheBroadcast ? await cache.memoryTiers() : []
    if (remote && !memory.length) return false
    await Promise.all((await baseKeys(input, app)).map((key) => cache.clear([key], remote ? memory : undefined)))
    return memory.length > 0
  }

  async function expire(input: Request | string): Promise<void> {
    await Promise.all((await baseKeys(input)).map((key) => cache.expire([key], true)))
  }

  async function resolveKeys(input: Request | string): Promise<string[]> {
    return Promise.all((await baseKeys(input)).map((key) => cache.key([key])))
  }

  const after = inner.onBeforeResponse
  const onBeforeResponse: typeof after =
    after &&
    (async (event, response) => {
      const replaced = await after(event, response)
      if (replaced !== undefined) {
        answered.delete(event)
        answerTagLists.delete(event)
      }
      return replaced
    })
  // the answer is the inner handler's own, replayed, so the route keeps the inner data type
  const cachedHandler = eventHandler({
    handler,
    onRequest: inner.onRequest,
    onBeforeResponse,
  }) as EventHandler as EventHandler<T>
  routeInvalidators.set(cachedHandler, invalidateRoute)
  return Object.assign(cachedHandler, { invalidate, expire, resolveKeys })
}

const routeInvalidators = new WeakMap<
  object,
  (input: string, remote: boolean, app?: TenantResolver) => Promise<boolean>
>()

/** Removes a cached handler's entries of the URL `input` for `invalidateRouteCache`, with the tenants of `app`; true when one of its tiers is a `memory` mount, and with `remote` only those tiers are cleared. */
export function invalidateCachedHandler(
  handler: object,
  input: string,
  remote: boolean,
  app?: TenantResolver,
): Promise<boolean> {
  return routeInvalidators.get(handler)?.(input, remote, app) ?? Promise.resolve(false)
}

/** The route-rule invalidation: true when it reached a `memory` mount; `remote` clears the `memory` mounts only. */
type RouteCacheInvalidator = (url: URL, remote: boolean) => Promise<boolean>

let routeCacheInvalidator: RouteCacheInvalidator | undefined

/** Called by the app handler so `invalidateRouteCache` reaches its route-rule caches. */
export function setRouteCacheInvalidator(invalidator: RouteCacheInvalidator | undefined): void {
  routeCacheInvalidator = invalidator
}

/** A concrete app path or a URL that `revalidatePath` or `invalidateRouteCache` revalidated, or a pattern with its `type`. */
export type IsrRevalidation = { path: string; type?: "page" | "layout" } | { url: URL }

let isrRevalidator: ((target: IsrRevalidation) => void) | undefined

/** Called by the vercel preset so `revalidatePath` and `invalidateRouteCache` reach the platform's ISR cache. */
export function setIsrRevalidator(revalidator: ((target: IsrRevalidation) => void) | undefined): void {
  isrRevalidator = revalidator
}

const platformKept = new WeakSet<Request>()

/** Called by the vercel preset for a request that came through a prerender function, whose answer the platform keeps. */
export function markPlatformKept(request: Request): Request {
  platformKept.add(request)
  return request
}

/** Notes on `event` that the platform keeps the answer of `request`; an in-process call never reaches the platform's cache. */
export function notePlatformKept(event: HamurEvent, request: Request): void {
  if (!platformKept.has(request) || callerOf(request)) return
  Object.assign(eventInternals(event).answer, { keptByPlatform: true, keptPath: appPath(event) })
}

let pageRouteResolver: ((pattern: string) => string | undefined) | undefined

/** Called by the app handler so `revalidatePath(pattern, "page")` finds the route name of a page file path. */
export function setPageRouteResolver(resolver: ((pattern: string) => string | undefined) | undefined): void {
  pageRouteResolver = resolver
}

/** Drops the page and server-route entries the route rules cached for an absolute URL. */
export async function invalidateRouteCache(url: string | URL): Promise<void> {
  const target = new URL(url)
  const memory = (await routeCacheInvalidator?.(target, false)) ?? false
  isrRevalidator?.({ url: target })
  await broadcast("invalidateRouteCache", [target.href], async () => memory)
}
