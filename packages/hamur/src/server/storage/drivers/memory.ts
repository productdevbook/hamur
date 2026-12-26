import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2173 } from "../../../shared/diagnostics/texts/server.ts"
import { MemoryCacheIndex } from "../../cache-generation.ts"
import { evictsEntries, inProcessLease, leasedDriver, namedDriver, type StorageDriver } from "../index.ts"
import { underPrefix } from "../keys.ts"

interface Entry {
  value: Uint8Array
  expires?: number
  mtime: number
}

export interface MemoryDriverOptions {
  /** Most entries held; a write past it drops the least recently written entries. No cap by default. */
  max?: number
  /** Most bytes held across all values; a write past it drops the least recently written entries, and a larger value is not stored. No cap by default. */
  maxBytes?: number
}

export interface MemoryDriver extends StorageDriver {
  /** Entries held, expired ones not yet dropped included. */
  readonly size: number
  /** Sum of the stored values' `byteLength`. */
  readonly bytes: number
  /** The `maxBytes` option, `undefined` without a cap. */
  readonly maxBytes: number | undefined
}

const SWEEP_INTERVAL_MS = 60_000
/** A number the serializer wrote as an integer. */
const INTEGER = /^-?(?:0|[1-9][0-9]*)$/
const encoder = new TextEncoder()
const decoder = new TextDecoder()

/**
 * `Map` + TTL timestamps; values are copied in and out so callers cannot change what is stored. A write drops every
 * expired entry when 60 s passed since the last sweep, and keeps at most `max` entries and `maxBytes` bytes, oldest write
 * first.
 */
export function memoryDriver(options: MemoryDriverOptions = {}): MemoryDriver {
  return memoryStore(options).driver
}

/** Only the implicit mount keeps the private reader. Driver calls always copy bytes out. */
export function memoryStore(options: MemoryDriverOptions) {
  const max = options?.max
  if (max !== undefined && (!Number.isInteger(max) || max < 1))
    throw new DiagnosticError(HAMUR_E2173, { driver: "memory", option: "max", kind: "a positive integer" })
  const maxBytes = options?.maxBytes
  if (maxBytes !== undefined && (!Number.isInteger(maxBytes) || maxBytes < 1))
    throw new DiagnosticError(HAMUR_E2173, { driver: "memory", option: "maxBytes", kind: "a positive integer" })
  const entries = new Map<string, Entry>()
  const caches = new MemoryCacheIndex()
  let bytes = 0
  const drop = (key: string) => {
    const entry = entries.get(key)
    if (!entry) return
    bytes -= entry.value.byteLength
    entries.delete(key)
    caches.drop(key)
  }
  let swept = Date.now()
  const live = (key: string): Entry | undefined => {
    const entry = entries.get(key)
    if (entry?.expires !== undefined && entry.expires <= Date.now()) {
      drop(key)
      return undefined
    }
    return entry
  }
  const keys = (prefix: string) => [...entries.keys()].filter((key) => underPrefix(key, prefix) && live(key))
  const sweep = () => {
    const now = Date.now()
    if (now - swept < SWEEP_INTERVAL_MS) return
    swept = now
    for (const [key, entry] of entries) if (entry.expires !== undefined && entry.expires <= now) drop(key)
  }
  const store = (key: string, value: Uint8Array, expires: number | undefined) => {
    sweep()
    if (maxBytes !== undefined && value.byteLength > maxBytes) return drop(key)
    // Retain before dropping the old copy so a rewrite keeps its expiration generation.
    caches.add(key)
    drop(key)
    entries.set(key, { value, expires, mtime: Date.now() })
    bytes += value.byteLength
    for (const oldest of entries.keys()) {
      if ((max === undefined || entries.size <= max) && (maxBytes === undefined || bytes <= maxBytes)) break
      drop(oldest)
    }
  }
  const driver: MemoryDriver = namedDriver("memory", {
    get size() {
      return entries.size
    },
    get bytes() {
      return bytes
    },
    get maxBytes() {
      return maxBytes
    },
    async getItem(key) {
      const entry = live(key)
      return entry && entry.value.slice()
    },
    async setItem(key, value, expires) {
      // `slice()` of a Node `Buffer` shares its memory; the constructor copies.
      store(key, new Uint8Array(value), expires)
    },
    async hasItem(key) {
      return live(key) !== undefined
    },
    async removeItem(key) {
      drop(key)
    },
    async getKeys(prefix) {
      return keys(prefix)
    },
    async clear(prefix) {
      for (const key of [...entries.keys()]) if (underPrefix(key, prefix)) drop(key)
    },
    async getMeta(key) {
      const entry = live(key)
      if (!entry) return undefined
      return {
        mtime: new Date(entry.mtime),
        size: entry.value.byteLength,
        ...(entry.expires === undefined ? {} : { expires: entry.expires }),
      }
    },
    async increment(key, by, expires) {
      const entry = live(key)
      const text = entry && decoder.decode(entry.value)
      if (text !== undefined && !INTEGER.test(text)) return undefined
      const next = (text === undefined ? 0 : Number(text)) + by
      if (!Number.isSafeInteger(next) || (text !== undefined && !Number.isSafeInteger(Number(text)))) return undefined
      store(key, encoder.encode(String(next)), entry ? entry.expires : expires)
      return next
    },
  })
  return {
    driver:
      max === undefined && maxBytes === undefined
        ? leasedDriver(driver, inProcessLease(driver))
        : evictsEntries(driver),
    counter(key: string) {
      const entry = live(key)
      if (!entry) return undefined
      // Only canonical integers can skip the payload decoder. A raw write may contain any payload.
      if (entry.value.byteLength > 17) return null
      const text = decoder.decode(entry.value)
      return INTEGER.test(text) ? Number(text) : null
    },
  }
}

export default memoryDriver
