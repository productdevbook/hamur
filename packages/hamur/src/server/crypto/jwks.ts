import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2251 } from "../../shared/diagnostics/server/HAMUR_E2251.ts"
import { HAMUR_E2252 } from "../../shared/diagnostics/server/HAMUR_E2252.ts"
import { perOwner } from "../in-flight.ts"
import { useStorage } from "../storage/index.ts"
import { byKid, JWTError, jwkFits, keyFor, type JWK, type JWTAlgorithm } from "./jws.ts"
import { sha256Sync } from "./sha256.ts"

export interface JWKSOptions {
  jwksUri: string
  /** Seconds the set is kept in the `cache` storage mount; default 600. */
  cacheTtl?: number
}

const FETCH_TIMEOUT = 5_000
const MAX_BYTES = 64 * 1024
const REFETCH_INTERVAL = 60_000
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

interface KeySet {
  fetchedAt: number
  keys: JWK[]
}

/** A set past its TTL is still used for this long while its URI cannot be fetched (stale on error). */
const STALE_FOR = 3_600_000
/** URIs whose set and fetch times are kept; the least recently used past this is dropped. */
const MAX_URIS = 32

interface UriState {
  set?: KeySet
  /** When this process last finished a fetch of the URI, whether it succeeded or not; a fetch still running is joined instead. */
  attemptedAt?: number
  failure?: JWTError
}

const states = new Map<string, UriState>()
/** The fetch of each URI running for this process, for one request on Workers. */
const inFlightOf = perOwner(() => new Map<string, Promise<KeySet>>())

function stateOf(uri: string): UriState {
  let state = states.get(uri)
  if (state) states.delete(uri)
  else state = {}
  states.set(uri, state)
  if (states.size > MAX_URIS) states.delete(states.keys().next().value!)
  return state
}

export const isJWKSOptions = (value: unknown): value is JWKSOptions =>
  typeof value === "object" && value !== null && !Array.isArray(value) && "jwksUri" in value

/** The URI and TTL of a JWKS option, checked at the call. */
export function jwksSource(options: JWKSOptions): { uri: string; ttl: number } {
  let url: URL | undefined
  try {
    url = new URL(options.jwksUri)
  } catch {}
  if (!url || !(url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))))
    throw new DiagnosticError(HAMUR_E2251, {})
  const ttl = options.cacheTtl ?? 600
  if (typeof ttl !== "number" || !(ttl > 0) || !Number.isFinite(ttl)) throw new DiagnosticError(HAMUR_E2252, {})
  return { uri: url.href, ttl }
}

const storageKey = (uri: string) =>
  `jwks:${Array.from(sha256Sync(new TextEncoder().encode(uri)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`

const isKeySet = (value: unknown): value is KeySet =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as KeySet).fetchedAt === "number" &&
  Array.isArray((value as KeySet).keys)

type Source = { uri: string; ttl: number }

/** The `CryptoKey`s of the set at `uri` that may have signed a token with `alg` and `kid`; a `kid` it lacks fetches the set again, at most once per URI per 60 s. */
export async function jwksKeys(source: Source, alg: JWTAlgorithm, kid: string | undefined): Promise<CryptoKey[]> {
  const state = stateOf(source.uri)
  const keys = await candidates(await current(source, state), alg, kid)
  if (keys.length) return keys
  const again = await candidates(await refreshOrStale(source, state), alg, kid)
  if (!again.length) throw noKey(alg, kid)
  return again
}

function noKey(alg: JWTAlgorithm, kid: string | undefined): JWTError {
  return new JWTError(
    "key",
    kid === undefined ? `no key of the JWKS fits ${alg}` : `no key of the JWKS has the token's kid and fits ${alg}`,
  )
}

async function candidates(set: KeySet, alg: JWTAlgorithm, kid: string | undefined): Promise<CryptoKey[]> {
  const keys: CryptoKey[] = []
  for (const jwk of byKid(set.keys, kid, (key) => key.kid)) {
    if (!jwkFits(jwk, alg, "verify")) continue
    const key = await keyFor(jwk, alg, "verify").catch(() => undefined)
    if (key) keys.push(key)
  }
  return keys
}

const fresh = (set: KeySet, ttl: number): boolean => Date.now() < set.fetchedAt + ttl * 1000
const usable = (set: KeySet, ttl: number): boolean => Date.now() < set.fetchedAt + ttl * 1000 + STALE_FOR

async function current(source: Source, state: UriState): Promise<KeySet> {
  if (state.set && fresh(state.set, source.ttl)) return state.set
  const stored = await useStorage("cache")
    .getItem(storageKey(source.uri))
    .catch(() => undefined)
  if (isKeySet(stored) && (!state.set || stored.fetchedAt > state.set.fetchedAt))
    state.set = { fetchedAt: stored.fetchedAt, keys: stored.keys }
  if (state.set && fresh(state.set, source.ttl)) return state.set
  return refreshOrStale(source, state)
}

/** A new set, fetched at most once per URI per 60 s; while it cannot be fetched, the last set within its TTL and an hour more. */
async function refreshOrStale(source: Source, state: UriState): Promise<KeySet> {
  const inFlight = inFlightOf()
  let pending = inFlight?.get(source.uri)
  if (!pending) {
    if (Date.now() - (state.attemptedAt ?? -Infinity) < REFETCH_INTERVAL) {
      if (state.set && usable(state.set, source.ttl)) return state.set
      throw state.failure ?? new JWTError("key", "the JWKS was fetched less than 60 s ago")
    }
    pending = load(source, state).finally(() => inFlight?.delete(source.uri))
    inFlight?.set(source.uri, pending)
  }
  try {
    return await pending
  } catch (error) {
    if (state.set && usable(state.set, source.ttl)) return state.set
    throw error
  }
}

async function load(source: Source, state: UriState): Promise<KeySet> {
  let keys: JWK[]
  try {
    keys = await fetchKeys(source.uri)
  } catch (error) {
    state.failure = error as JWTError
    throw error
  } finally {
    state.attemptedAt = Date.now()
  }
  const set: KeySet = { fetchedAt: Date.now(), keys }
  state.set = set
  state.failure = undefined
  await useStorage("cache")
    .setItem(storageKey(source.uri), set, { ttl: source.ttl + STALE_FOR / 1000 })
    .catch(() => {})
  return set
}

/** RFC 7517 §5: the keys of the set; keys of a type this module does not use, and symmetric keys, which a published set must not hold, are left out. */
async function fetchKeys(uri: string): Promise<JWK[]> {
  let text: string
  try {
    const response = await fetch(uri, {
      headers: { accept: "application/jwk-set+json, application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    })
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {})
      throw new JWTError("key", `the JWKS answered ${response.status}`)
    }
    text = await readLimited(response)
  } catch (error) {
    if (error instanceof JWTError) throw error
    throw new JWTError("key", `the JWKS could not be fetched: ${(error as Error)?.message ?? String(error)}`)
  }
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new JWTError("key", "the JWKS is not JSON")
  }
  const keys = (body as { keys?: unknown } | null)?.keys
  if (typeof body !== "object" || body === null || !Array.isArray(keys))
    throw new JWTError("key", "the JWKS is not { keys: JWK[] }")
  return keys.filter(
    (key): key is JWK => typeof key === "object" && key !== null && typeof key.kty === "string" && key.kty !== "oct",
  )
}

async function readLimited(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length"))
  if (declared > MAX_BYTES) {
    await response.body?.cancel().catch(() => {})
    throw new JWTError("key", "the JWKS is over 64 KB")
  }
  const chunks: Uint8Array[] = []
  let total = 0
  const reader = response.body?.getReader()
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > MAX_BYTES) {
        await reader.cancel().catch(() => {})
        throw new JWTError("key", "the JWKS is over 64 KB")
      }
      chunks.push(value)
    }
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new JWTError("key", "the JWKS is not UTF-8")
  }
}
