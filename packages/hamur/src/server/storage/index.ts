import {
  HAMUR_E2210,
  HAMUR_E2211,
  HAMUR_E2214,
  HAMUR_E2215,
  HAMUR_E2216,
  HAMUR_E2217,
  HAMUR_E2218,
  HAMUR_E2219,
  HAMUR_E2220,
  HAMUR_E2221,
  HAMUR_E2222,
  HAMUR_E2225,
  HAMUR_E2226,
  HAMUR_E2227,
  HAMUR_E2228,
  HAMUR_E2229,
  HAMUR_E2230,
  HAMUR_E2231,
  HAMUR_W2032,
  HAMUR_W2033,
} from "../../shared/diagnostics/texts/server.ts"
import { ambientPayloadTypes, parse, stringify, transport } from "../../shared/serialize.ts"
import { memoryDriver, memoryStore, type MemoryResponse } from "./drivers/memory.ts"
import { readFilesAsValues } from "./files.ts"
import { normalizeKey, underPrefix } from "./keys.ts"
import { activeTrace, inSpan } from "../telemetry/trace.ts"
import { useLogger } from "../event.ts"
import { keyedLock } from "../in-flight.ts"
import { encryptedDriver } from "./encrypt.ts"
import { isPlainObject, layerWithEncrypt } from "./secrets.ts"
import { isEnvRef } from "../../shared/env-ref.ts"
import { envValue } from "../../runtime/env.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"

export { normalizeKey, underPrefix } from "./keys.ts"

/** What a driver stores: bytes, with an optional expiry time in ms since the epoch. Keys arrive normalized. */
export interface StorageDriver {
  getItem(key: string): Promise<Uint8Array | undefined>
  setItem(key: string, value: Uint8Array, expires?: number): Promise<void>
  hasItem(key: string): Promise<boolean>
  removeItem(key: string): Promise<void>
  /** Keys equal to `prefix` or below it (`prefix:…`); every key for `""`. */
  getKeys(prefix: string): Promise<string[]>
  clear(prefix: string): Promise<void>
  /** The values of `keys` in their order, `undefined` for a missing or expired item; one round trip where the backend has one. */
  getItems?(keys: string[]): Promise<Array<Uint8Array | undefined>>
  /** Applies every item in one call (`expires` in ms since the epoch; a `value` of `undefined` removes the key); a later item of the same key wins. */
  setItems?(items: Array<{ key: string; value: Uint8Array | undefined; expires?: number }>): Promise<void>
  /** What the backend knows of a live item; `undefined` when it is missing or expired. */
  getMeta?(key: string): Promise<StorageMeta | undefined>
  /** Adds `by` atomically and gives the new value; a missing key starts at 0 and gets `expires`; `undefined`, storing nothing, when the stored value or the result is not a safe integer. */
  increment?(key: string, by: number, expires?: number): Promise<number | undefined>
  /** Calls `callback` for changes made outside this driver's own writes, such as another process writing the files; returns a function that stops it. Writes through this process are announced by `Storage` itself. */
  watch?(callback: (event: StorageEvent, key: string) => void): () => void
  /** Releases what the driver holds (a socket, a database handle); called by `unmountStorage`, a replacing `mountStorage` and the drain. */
  dispose?(): void | Promise<void>
}

/** What the backend knows of an item (`expires` in ms since the epoch) and the custom fields of `setMeta`. */
export interface StorageMeta {
  mtime?: Date
  size?: number
  expires?: number
  [custom: string]: unknown
}

export type StorageEvent = "update" | "remove"

export interface SetItemOptions {
  /** Seconds until the item expires. */
  ttl?: number
}

/** Maps key patterns to value types, such as `{ [k: `user:${string}`]: User; count: number }`. */
export type StorageSchema = object

type Matching<S, K extends string> = { [P in keyof S & string]: K extends P ? S[P] : never }[keyof S & string]

type Untyped<T> = unknown extends T ? true : false

/** `a/b` and `a\\b` as `a:b`, as `normalizeKey` reads them. */
export type NormalKey<T extends string> = T extends `${infer A}/${infer B}`
  ? NormalKey<`${A}:${B}`>
  : T extends `${infer A}\\${infer B}`
    ? NormalKey<`${A}:${B}`>
    : T

/** `user:`, `user/` and `:user` as `user`. */
export type NormalBase<T extends string> =
  NormalKey<T> extends infer N extends string
    ? N extends `${infer A}:`
      ? NormalBase<A>
      : N extends `:${infer A}`
        ? NormalBase<A>
        : N
    : never

export type Under<P extends string> = string extends P ? "" : P

/** The value type of `K` below `P`: that of the patterns it matches, and `unknown` for a plain `string` or an untyped storage. */
export type ValueOf<S, P extends string, K extends string> =
  Untyped<S> extends true
    ? unknown
    : K extends unknown
      ? string extends K
        ? unknown
        : Matching<S, `${Under<P>}${NormalKey<K>}`>
      : never

/** `K` when a schema allows it: a literal key must match a pattern, a plain `string` always passes. */
export type KnownKey<S, P extends string, K extends string> =
  Untyped<S> extends true
    ? K
    : K extends unknown
      ? string extends K
        ? K
        : [Matching<S, `${Under<P>}${NormalKey<K>}`>] extends [never]
          ? never
          : K
      : never

type Wide<K extends string> = string extends K ? unknown : never

type Item<S, P extends string, K extends string> = K extends unknown
  ? { key: K; value: ValueOf<S, P, K> | undefined; options?: SetItemOptions }
  : never

export interface Storage<S extends StorageSchema = any, P extends string = any> {
  getItem<K extends string>(key: K & KnownKey<S, P, K>): Promise<ValueOf<S, P, K> | undefined>
  getItem<T = unknown, K extends string = string>(key: K & Wide<K>): Promise<T | undefined>
  setItem<K extends string>(
    key: K & KnownKey<S, P, K>,
    value: ValueOf<S, P, K> | undefined,
    options?: SetItemOptions,
  ): Promise<void>
  hasItem(key: string): Promise<boolean>
  removeItem(key: string): Promise<void>
  /** Keys at or below `prefix`; `maxDepth` counts the segments below it, and the prefix itself is depth 0. */
  getKeys(prefix?: string, options?: { maxDepth?: number }): Promise<string[]>
  clear(prefix?: string): Promise<void>
  /** The values of `keys` in the given order, `undefined` for a missing key. */
  getItems<K extends string>(
    keys: Array<K & KnownKey<S, P, K>>,
  ): Promise<Array<{ key: K; value: ValueOf<S, P, K> | undefined }>>
  getItems<T = unknown, K extends string = string>(
    keys: Array<K & Wide<K>>,
  ): Promise<Array<{ key: string; value: T | undefined }>>
  /** Writes every item; a value of `undefined` removes the key, as `setItem` does. */
  setItems<K extends string>(
    items: Array<{ key: K; value: unknown; options?: SetItemOptions }> & Array<Item<S, P, K & KnownKey<S, P, K>>>,
  ): Promise<void>
  getItemRaw(key: string): Promise<Uint8Array | undefined>
  setItemRaw(key: string, value: Uint8Array, options?: SetItemOptions): Promise<void>
  getMeta(key: string): Promise<StorageMeta>
  setMeta(key: string, meta: Record<string, unknown>): Promise<void>
  removeMeta(key: string): Promise<void>
  /** Adds `by` (default 1) and gives the new value; `ttl` applies only when this call creates the key. */
  increment(key: string, by?: number, options?: SetItemOptions): Promise<number>
  /** Calls `callback` after every change to an item, made through this process or, on `fs`, by another; `unwatch` stops it. A callback's throw is logged at `error` and does not stop the others. */
  watch(callback: (event: StorageEvent, key: string) => void): () => void
}

function expiry(options: SetItemOptions | undefined): number | undefined {
  const ttl = options?.ttl
  if (ttl === undefined) return undefined
  if (typeof ttl !== "number" || !(ttl > 0) || !Number.isFinite(ttl)) throw new DiagnosticError(HAMUR_E2214, {})
  return Math.ceil(Date.now() + ttl * 1000)
}

/** Calls kept in flight by the fallback of a batch on a driver without `getItems`/`setItems`. */
const BATCH_CONCURRENCY = 16

/** `Promise.all` of `work` over `items` with at most `BATCH_CONCURRENCY` in flight, in order; after a failure nothing new starts and the failure of the lowest index is thrown. */
async function mapLimited<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  const failures = new Map<number, unknown>()
  let next = 0
  const lane = async () => {
    while (!failures.size && next < items.length) {
      const i = next++
      try {
        results[i] = await work(items[i]!)
      } catch (error) {
        failures.set(i, error)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(BATCH_CONCURRENCY, items.length) }, lane))
  if (failures.size) throw failures.get(Math.min(...failures.keys()))
  return results
}

/** Runs both and gives both results; when both fail, the first's failure is the one thrown, so an error names the caller's key and not its `<key>$`. */
async function together<A, B>(first: Promise<A>, second: Promise<B>): Promise<[A, B]> {
  const [a, b] = await Promise.allSettled([first, second])
  if (a.status === "rejected") throw a.reason
  if (b.status === "rejected") throw b.reason
  return [a.value, b.value]
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** A `storage.<operation> <mount>` span while the request running now is sampled. */
function traced<T>(mount: string | undefined, operation: string, work: () => Promise<T>): Promise<T> {
  const trace = mount === undefined ? undefined : activeTrace()
  if (!trace?.span) return work()
  return inSpan(
    trace,
    `storage.${operation} ${mount}`,
    { "hamur.storage.mount": mount!, "hamur.storage.operation": operation },
    work,
  )
}

const META = "$"

/** A key of an item: normalized, and refused when its last segment ends in `$`, which marks metadata. */
function itemKey(key: string): string {
  const normalized = normalizeKey(key)
  if (normalized.endsWith(META)) throw new DiagnosticError(HAMUR_E2210, { key: JSON.stringify(key) })
  return normalized
}

const kind = (value: unknown): string => {
  if (typeof value === "number" || value === undefined || value === null) return String(value)
  if (Array.isArray(value)) return "an array"
  const type = typeof value
  return type === "object" ? "an object" : `a ${type}`
}

/** The parsed value, or the bytes when the serializer cannot read them. */
function storedValue(bytes: Uint8Array): unknown {
  try {
    return parse(decoder.decode(bytes))
  } catch {
    return bytes
  }
}

const names = new WeakMap<StorageDriver, string>()

/** Names a built-in driver, or a first-party one such as `@hamur/db`'s `db`, for the warning of a non-atomic `increment` and `storageMountDriver`. */
export function namedDriver<D extends StorageDriver>(name: string, driver: D): D {
  names.set(driver, name)
  return driver
}

const evictingDrivers = new WeakSet<StorageDriver>()

/** Marks a driver that drops live entries to stay under a cap: it cannot keep a counter until its `ttl`. */
export function evictsEntries<D extends StorageDriver>(driver: D): D {
  evictingDrivers.add(driver)
  return driver
}

const driverLocks = new WeakMap<StorageDriver, ReturnType<typeof keyedLock>>()

/** Runs `work` after every earlier `work` of the same driver and key in this process. */
function locked<T>(driver: StorageDriver, key: string, work: () => Promise<T>): Promise<T> {
  let lock = driverLocks.get(driver)
  if (!lock) driverLocks.set(driver, (lock = keyedLock()))
  return lock(key, work)
}

const warnedDrivers = new WeakSet<StorageDriver>()

/** One `warn` per driver whose counters and leases hold in this process only. */
function warnNotAtomic(driver: StorageDriver): void {
  if (warnedDrivers.has(driver)) return
  warnedDrivers.add(driver)
  useLogger()
    .child({ name: "hamur" })
    .warn(diagnostic(HAMUR_W2032, { names: names.get(driver) ?? "a custom driver" }))
}

/** How a driver keeps a lease: the key holds a value of its holder, so nobody else removes it. Each call is one atomic step. */
export interface StorageLease {
  /** The lease holds for every process that uses the backend, not for this one only. */
  shared: boolean
  /** Writes `holder` at `key` until `expires`, unless a live item is there; true when it did. */
  acquire(key: string, holder: string, expires: number): Promise<boolean>
  /** Removes `key` when it holds `holder`; true when it did. */
  release(key: string, holder: string): Promise<boolean>
}

const leases = new WeakMap<StorageDriver, StorageLease>()

/** Gives a driver the lease `withLock` takes; a driver without one cannot hold a lock. */
export function leasedDriver<D extends StorageDriver>(driver: D, lease: StorageLease): D {
  leases.set(driver, lease)
  return driver
}

/** The lease of a driver whose items only this process writes, under the lock of the driver and key. */
export function inProcessLease(driver: StorageDriver): StorageLease {
  return {
    shared: false,
    acquire(key, holder, expires) {
      if (!driver.increment) warnNotAtomic(driver)
      return locked(driver, key, async () => {
        if ((await driver.getItem(key)) !== undefined) return false
        await driver.setItem(key, encoder.encode(holder), expires)
        return true
      })
    },
    release: (key, holder) =>
      locked(driver, key, async () => {
        const bytes = await driver.getItem(key)
        if (bytes === undefined || decoder.decode(bytes) !== holder) return false
        await driver.removeItem(key)
        return true
      }),
  }
}

/** What `<key>$` holds: the custom fields and the item's expiry, which it shares, so it ends with the item. */
interface MetaRecord {
  fields: Record<string, unknown>
  expires?: number
}

const withExpiry = (expires: number | undefined) => (expires === undefined ? {} : { expires })

const clearers = new WeakMap<object, (key: string) => Promise<unknown>>()

/** Registers how a storage clears exactly below `key:`, which keeps the item `key` itself. */
export function onClearBelow(storage: object, clear: (key: string) => Promise<unknown>): void {
  clearers.set(storage, clear)
}

/** Clears the items below `key:` through the driver's own `clear`, and never the item `key`; `undefined` for a storage that does not say how. */
export function clearBelow(storage: object, key: string): Promise<unknown> | undefined {
  return clearers.get(storage)?.(key)
}

type StorageListener = (event: StorageEvent, key: string) => void

interface Entry {
  callback: StorageListener
  state: Watching
}

interface Watching {
  entries: Set<Entry>
  captures: Set<Set<string>>
  stop?: () => void
}

const watching = new WeakMap<StorageDriver, Watching>()

function stateOf(driver: StorageDriver): Watching {
  let state = watching.get(driver)
  if (!state) watching.set(driver, (state = { entries: new Set(), captures: new Set() }))
  return state
}

const logWatchFailure = (error: unknown, message: string) =>
  useLogger()
    .child({ name: "hamur" })
    .error(error as Error, message)

/** Tells the listeners of every `Storage` over `driver` that the item `key` changed. */
export function announce(driver: StorageDriver, event: StorageEvent, key: string): void {
  const state = watching.get(driver)
  if (!state) return
  if (event === "update") for (const seen of state.captures) seen.add(key)
  for (const entry of [...state.entries]) {
    const failed = (error: unknown) =>
      logWatchFailure(error, `storage watch callback failed for ${JSON.stringify(key)}`)
    try {
      const result = entry.callback(event, key) as unknown
      if (typeof (result as PromiseLike<unknown> | undefined)?.then === "function")
        (result as PromiseLike<unknown>).then(undefined, failed)
    } catch (error) {
      failed(error)
    }
  }
}

export const isWatched = (driver: StorageDriver): boolean => (watching.get(driver)?.entries.size ?? 0) > 0

/** What the driver reports from outside this process: an item, or the `<key>$` of its metadata, which is the item changing. */
function startWatcher(driver: StorageDriver, state: Watching): void {
  if (state.stop || !driver.watch || !state.entries.size) return
  let queue: Promise<void> = Promise.resolve()
  const forward = (event: StorageEvent, key: string) => {
    queue = queue
      .then(async () => {
        const item = key.replace(/\$+$/, "")
        if (!item) return
        if (item === key) announce(driver, event, key)
        else if (await driver.hasItem(item)) announce(driver, "update", item)
      })
      .catch((error) => logWatchFailure(error, `storage watch could not read ${JSON.stringify(key)}`))
  }
  try {
    state.stop = driver.watch(forward)
  } catch (error) {
    logWatchFailure(
      error,
      "storage watch: changes made by other processes are not reported, the driver could not start its watcher",
    )
  }
}

function watchDriver(driver: StorageDriver, callback: StorageListener): () => void {
  if (typeof callback !== "function") throw new DiagnosticError(HAMUR_E2215, {})
  const state = stateOf(driver)
  const entry: Entry = { callback, state }
  state.entries.add(entry)
  startWatcher(driver, state)
  return () => {
    const current = entry.state
    if (!current.entries.delete(entry) || current.entries.size) return
    const stop = current.stop
    current.stop = undefined
    stop?.()
  }
}

/** Hands the listeners of a replaced driver to its successor, which starts watching if anyone listens. */
function moveWatchers(from: StorageDriver, to: StorageDriver): void {
  const old = watching.get(from)
  if (from === to || !old?.entries.size) return
  const stop = old.stop
  old.stop = undefined
  try {
    stop?.()
  } catch {}
  const next = stateOf(to)
  for (const entry of old.entries) {
    entry.state = next
    next.entries.add(entry)
  }
  old.entries.clear()
  startWatcher(to, next)
}

/** Runs `work` (a `clear` of `prefix`) and announces `"remove"` for the items that are gone afterwards, those written while it ran included. */
export async function clearing(driver: StorageDriver, prefix: string, work: () => Promise<unknown>): Promise<void> {
  const state = watching.get(driver)
  if (!state?.entries.size) {
    await work()
    return
  }
  const listed = async () => (await driver.getKeys(prefix)).filter((key) => !key.endsWith(META))
  const seen = new Set<string>()
  state.captures.add(seen)
  let before: string[]
  let failure: { error: unknown } | undefined
  try {
    before = await listed()
    try {
      await work()
    } catch (error) {
      failure = { error }
    }
  } catch (error) {
    state.captures.delete(seen)
    throw error
  }
  state.captures.delete(seen)
  const after = new Set(await listed())
  const candidates = new Set([...before, ...[...seen].filter((key) => underPrefix(key, prefix))])
  for (const key of candidates) if (!after.has(key)) announce(driver, "remove", key)
  if (failure) throw failure.error
}

const fileDrivers = new WeakSet<StorageDriver>()

/** Marks a driver whose items are files it did not write: its `Storage` reads them as values (`readFilesAsValues`). */
export function readsFiles<D extends StorageDriver>(driver: D): D {
  fileDrivers.add(driver)
  return driver
}

async function recordOf(driver: StorageDriver, key: string): Promise<MetaRecord | undefined> {
  const bytes = await driver.getItem(key + META)
  return bytes === undefined ? undefined : (parse(decoder.decode(bytes)) as MetaRecord)
}

const putRecord = (driver: StorageDriver, key: string, record: MetaRecord) =>
  driver.setItem(key + META, encoder.encode(stringify(record, key + META)), record.expires)

export async function keepExpiry(driver: StorageDriver, key: string, expires: number | undefined): Promise<void> {
  const record = await recordOf(driver, key)
  if (record) await putRecord(driver, key, { fields: record.fields, ...withExpiry(expires) })
  else if (!driver.getMeta && expires !== undefined) await putRecord(driver, key, { fields: {}, expires })
}

export async function recordedExpiry(driver: StorageDriver, key: string): Promise<number | undefined> {
  return (await recordOf(driver, key))?.expires
}

export async function dropRecord(driver: StorageDriver, key: string): Promise<void> {
  const record = driver.getMeta ? undefined : await recordOf(driver, key)
  if (record?.expires !== undefined && (await driver.hasItem(key)))
    await putRecord(driver, key, { fields: {}, expires: record.expires })
  else await driver.removeItem(key + META)
}

const readOnlyErrors = new WeakSet<object>()

export function readOnlyError(message: string): TypeError {
  const error = new TypeError(message)
  readOnlyErrors.add(error)
  return error
}

export const isReadOnlyError = (error: unknown): error is TypeError =>
  typeof error === "object" && error !== null && readOnlyErrors.has(error)

/** Update the metadata expiry alongside the value, including on drivers without native metadata. */
async function writeWithMeta(driver: StorageDriver, key: string, written: Promise<void>, expires: number | undefined) {
  const [, record] = await together(written, recordOf(driver, key))
  if (record) await putRecord(driver, key, { fields: record.fields, ...withExpiry(expires) })
  else if (!driver.getMeta && expires !== undefined) await putRecord(driver, key, { fields: {}, expires })
}

/** `mount` names the storage in its tracing spans; without it the storage makes none. */
export function createStorage(driver: StorageDriver, mount?: string): Storage {
  const storage = buildStorage(driver, mount)
  if (!fileDrivers.has(driver)) return storage
  const files = readFilesAsValues(storage)
  onClearBelow(files, (key) => clearBelow(storage, key)!)
  return files
}

function buildStorage(driver: StorageDriver, mount?: string): Storage {
  const label = `storage${mount === undefined ? "" : ` ${JSON.stringify(mount)}`}`

  const readMany = (keys: string[]): Promise<Array<Uint8Array | undefined>> =>
    driver.getItems ? driver.getItems(keys) : mapLimited(keys, (key) => driver.getItem(key))

  const putMany = async (
    items: Array<{ key: string; value: Uint8Array | undefined; expires?: number }>,
  ): Promise<void> => {
    if (driver.setItems) await driver.setItems(items)
    else
      await mapLimited(items, (item) =>
        item.value === undefined ? driver.removeItem(item.key) : driver.setItem(item.key, item.value, item.expires),
      )
  }

  /** The fallback increment's read-modify-write would write its old sum over what `work` writes. */
  const holding = <T>(keys: string[], work: () => Promise<T>): Promise<T> =>
    driver.increment
      ? work()
      : // one order for every batch, and a turn between two locks so a large batch does not nest on the stack
        [...keys]
          .sort()
          .reduceRight<() => Promise<T>>(
            (next, key) => () => locked(driver, key, () => Promise.resolve().then(next)),
            work,
          )()

  const readRecord = (key: string) => recordOf(driver, key)
  const writeRecord = (key: string, record: MetaRecord) => putRecord(driver, key, record)

  /** The live item's expiry, `null` when the item is missing; a driver without `getMeta` keeps it in `<key>$`. */
  async function expiryOf(key: string): Promise<number | undefined | null> {
    if (driver.getMeta) {
      const meta = await driver.getMeta(key)
      return meta === undefined ? null : meta.expires
    }
    const [found, record] = await Promise.all([driver.hasItem(key), readRecord(key)])
    return found ? record?.expires : null
  }

  const write = (key: string, bytes: Uint8Array, expires: number | undefined) =>
    writeWithMeta(driver, key, driver.setItem(key, bytes, expires), expires)

  /** `write` and `removeBoth` for many items in one `putMany`: the `<key>$` of the written keys is read first, then values, refreshed records and removals go in one call, which `sqlite` runs as one transaction. */
  async function applyMany(
    writes: Array<{ key: string; value: Uint8Array; expires: number | undefined }>,
    removals: string[],
  ): Promise<void> {
    const records = writes.length ? await readMany(writes.map((item) => item.key + META)) : []
    const batch: Array<{ key: string; value: Uint8Array | undefined; expires?: number }> = [...writes]
    writes.forEach(({ key, expires }, i) => {
      const bytes = records[i]
      const fields =
        bytes === undefined
          ? !driver.getMeta && expires !== undefined
            ? {}
            : undefined
          : (parse(decoder.decode(bytes)) as MetaRecord).fields
      if (fields)
        batch.push({
          key: key + META,
          value: encoder.encode(stringify({ fields, ...withExpiry(expires) }, key + META)),
          expires,
        })
    })
    for (const key of removals) batch.push({ key, value: undefined }, { key: key + META, value: undefined })
    if (batch.length) await putMany(batch)
  }

  function incrementError(key: string, by: number, bytes: Uint8Array | undefined): Error {
    const value = bytes === undefined ? undefined : storedValue(bytes)
    const where = `${label}: increment of ${JSON.stringify(key)}`
    if (Number.isSafeInteger(value))
      return new RangeError(`${where} by ${by} leaves the safe integer range (the value is ${value})`)
    if (Number.isInteger(value)) return new TypeError(`${where} needs a safe integer value (got ${value})`)
    return new TypeError(`${where} needs an integer value (got ${value instanceof Uint8Array ? "bytes" : kind(value)})`)
  }

  async function incrementInProcess(key: string, by: number, expires: number | undefined): Promise<number> {
    warnNotAtomic(driver)
    return locked(driver, key, async () => {
      const kept = await expiryOf(key)
      const bytes = kept === null ? undefined : await driver.getItem(key)
      if (bytes === undefined) {
        await write(key, encoder.encode(String(by)), expires)
        return by
      }
      const current = storedValue(bytes)
      const next = (current as number) + by
      if (!Number.isSafeInteger(current) || !Number.isSafeInteger(next)) throw incrementError(key, by, bytes)
      await driver.setItem(key, encoder.encode(String(next)), kept ?? undefined)
      return next
    })
  }

  const removeBoth = (key: string) => {
    const remove = () =>
      together(driver.removeItem(key), driver.removeItem(key + META)).then(() => {
        announce(driver, "remove", key)
      })
    return holding([key], remove)
  }

  const storage: Storage = {
    getItem: <T>(key: string) =>
      traced(mount, "getItem", async () => {
        const bytes = await driver.getItem(itemKey(key))
        return bytes === undefined ? undefined : (parse(decoder.decode(bytes)) as T)
      }),
    setItem: (key, value, options) =>
      traced(mount, "setItem", async () => {
        const normalized = itemKey(key)
        if (value === undefined) return removeBoth(normalized)
        const bytes = encoder.encode(stringify(value, normalized))
        const expires = expiry(options)
        await holding([normalized], () => write(normalized, bytes, expires))
        announce(driver, "update", normalized)
      }),
    hasItem: async (key) => driver.hasItem(itemKey(key)),
    removeItem: (key) => traced(mount, "removeItem", async () => removeBoth(itemKey(key))),
    getKeys: (prefix = "", options) =>
      traced(mount, "getKeys", async () => {
        const maxDepth = options?.maxDepth
        if (maxDepth !== undefined && (!Number.isInteger(maxDepth) || maxDepth < 0))
          throw new DiagnosticError(HAMUR_E2216, { got: kind(maxDepth) })
        const normalized = normalizeKey(prefix, true)
        const keys = (await driver.getKeys(normalized)).filter((key) => !key.endsWith(META))
        if (maxDepth === undefined) return keys
        const base = normalized ? normalized.split(":").length : 0
        return keys.filter((key) => key.split(":").length - base <= maxDepth)
      }),
    getItems: <T>(keys: string[]) =>
      traced(mount, "getItems", async () => {
        const normalized = keys.map(itemKey)
        if (!normalized.length) return []
        const found = await readMany(normalized)
        return keys.map((key, i) => ({
          key,
          value: found[i] === undefined ? undefined : (parse(decoder.decode(found[i]!)) as T),
        }))
      }),
    setItems: (items) =>
      traced(mount, "setItems", async () => {
        const last = new Map<string, { value: unknown; expires: number | undefined }>()
        for (const item of items) {
          const key = itemKey(item.key)
          const expires = expiry(item.options)
          last.delete(key)
          last.set(key, { value: item.value, expires })
        }
        const writes: Array<{ key: string; value: Uint8Array; expires: number | undefined }> = []
        const removals: string[] = []
        for (const [key, { value, expires }] of last) {
          if (value === undefined) removals.push(key)
          else writes.push({ key, value: encoder.encode(stringify(value, key)), expires })
        }
        await holding([...last.keys()], () => applyMany(writes, removals))
        for (const key of removals) announce(driver, "remove", key)
        for (const { key } of writes) announce(driver, "update", key)
      }),
    clear: (prefix = "") =>
      traced(mount, "clear", async () => {
        const normalized = normalizeKey(prefix, true)
        if (normalized.endsWith(META)) throw new DiagnosticError(HAMUR_E2211, { prefix: JSON.stringify(prefix) })
        await clearing(driver, normalized, async () => {
          await driver.clear(normalized)
          if (normalized) await driver.removeItem(normalized + META)
        })
      }),
    getItemRaw: async (key) => driver.getItem(itemKey(key)),
    async setItemRaw(key, value, options) {
      if (!(value instanceof Uint8Array)) throw new DiagnosticError(HAMUR_E2217, {})
      const normalized = itemKey(key)
      const expires = expiry(options)
      await holding([normalized], () => write(normalized, value, expires))
      announce(driver, "update", normalized)
    },
    getMeta: (key) =>
      traced(mount, "getMeta", async () => {
        const normalized = itemKey(key)
        const [native, record] = await Promise.all([
          driver.getMeta
            ? driver.getMeta(normalized)
            : driver.hasItem(normalized).then((found) => (found ? {} : undefined)),
          readRecord(normalized),
        ])
        if (native === undefined) return {}
        return { ...record?.fields, ...(driver.getMeta ? {} : withExpiry(record?.expires)), ...native }
      }),
    setMeta: (key, meta) =>
      traced(mount, "setMeta", async () => {
        const normalized = itemKey(key)
        if (typeof meta !== "object" || meta === null || Array.isArray(meta))
          throw new DiagnosticError(HAMUR_E2218, { got: kind(meta) })
        const expires = await expiryOf(normalized)
        if (expires === null) throw new DiagnosticError(HAMUR_E2219, { label, key: JSON.stringify(key) })
        await writeRecord(normalized, { fields: meta, ...withExpiry(expires) })
        announce(driver, "update", normalized)
      }),
    removeMeta: (key) =>
      traced(mount, "removeMeta", async () => {
        const normalized = itemKey(key)
        const record = driver.getMeta ? undefined : await readRecord(normalized)
        if (record?.expires !== undefined) await writeRecord(normalized, { fields: {}, expires: record.expires })
        else await driver.removeItem(normalized + META)
        announce(driver, "update", normalized)
      }),
    increment: (key, by = 1, options) =>
      traced(mount, "increment", async () => {
        const normalized = itemKey(key)
        if (!Number.isInteger(by)) throw new DiagnosticError(HAMUR_E2220, { got: kind(by) })
        if (!Number.isSafeInteger(by)) throw new DiagnosticError(HAMUR_E2221, { got: by })
        const expires = expiry(options)
        const next = driver.increment
          ? await driver.increment(normalized, by, expires)
          : await incrementInProcess(normalized, by, expires)
        if (next === undefined) throw incrementError(normalized, by, await driver.getItem(normalized))
        announce(driver, "update", normalized)
        return next
      }),
    watch: (callback) => watchDriver(driver, callback),
  }
  onClearBelow(storage, (key) =>
    traced(mount, "clear", () => {
      const below = `${itemKey(key)}:`
      return clearing(driver, below, () => driver.clear(below))
    }),
  )
  return storage
}

interface Mount {
  storage: Storage
  driver?: StorageDriver
  active: number
  retired: boolean
  idle: Array<() => void>
  enter?: <T>(work: (driver: StorageDriver) => Promise<T>) => Promise<T>
  /** The driver the mount's `Storage` announces changes on; a stand-in until a deferred mount opens, whose listeners then move to it. */
  watched: StorageDriver
  /** Set once the mount opens: `encrypt` seals its values. */
  sealed?: boolean
  /** Set when `useStorage` made the mount in memory because nothing named it. */
  implicit?: {
    store: ReturnType<typeof memoryStore>
    methods: Pick<Storage, "getItem" | "getItems" | "setItem">
    driverRead: StorageDriver["getItem"]
    driverWrite: StorageDriver["setItem"]
    increment: StorageDriver["increment"]
  }
}

const STORAGE_METHODS = [
  "getItem",
  "setItem",
  "hasItem",
  "removeItem",
  "getKeys",
  "getItems",
  "setItems",
  "clear",
  "getItemRaw",
  "setItemRaw",
  "getMeta",
  "setMeta",
  "removeMeta",
  "increment",
] as const satisfies ReadonlyArray<keyof Storage>

/** `driver` is what the storage handler serves and the drain disposes; `storage`, the sealing driver under `encrypt`, is what the mount's `Storage` writes through. */
interface Opened {
  driver: StorageDriver
  storage?: StorageDriver
}

const mounts = new Map<string, Mount>()
const disposals = new WeakMap<StorageDriver, Promise<void>>()
const releases = new Set<Promise<void>>()
/** Retired mounts with calls in flight; the last of them that shares a driver disposes it. */
const retiring = new Set<Mount>()

function countedCalls(name: string, mount: Mount) {
  const settle = () => {
    if (--mount.active === 0) for (const done of mount.idle.splice(0)) done()
  }
  return <A extends unknown[]>(call: (...args: A) => Promise<unknown>) =>
    (...args: A) => {
      if (mount.retired)
        return Promise.reject(
          new Error(
            `storage ${JSON.stringify(name)} was unmounted; call useStorage(${JSON.stringify(name)}) for the current mount`,
          ),
        )
      mount.active++
      let result: Promise<unknown>
      try {
        result = call(...args)
      } catch (error) {
        result = Promise.reject(error)
      }
      return result.finally(settle)
    }
}

/** A mount whose `Storage` counts its calls in flight and, once retired, refuses new ones; `open` runs at its first call, and again after a first call it failed. */
function mountOf(name: string, open: () => Opened, driver?: StorageDriver): Mount {
  const mount: Mount = {
    storage: undefined as unknown as Storage,
    driver,
    active: 0,
    retired: false,
    idle: [],
    watched: driver ?? ({} as StorageDriver),
  }
  let inner: Storage | undefined
  const opened = (): Storage => {
    if (inner) return inner
    const { driver, storage = driver } = open()
    mount.driver = driver
    mount.sealed = storage !== driver
    inner = createStorage(storage, name)
    moveWatchers(mount.watched, storage)
    mount.watched = storage
    return inner
  }
  const counted = countedCalls(name, mount)
  const methods = STORAGE_METHODS.map((method) => [
    method,
    counted((...args: unknown[]) => (opened()[method] as (...args: unknown[]) => Promise<unknown>)(...args)),
  ])
  mount.enter = <T>(work: (driver: StorageDriver) => Promise<T>): Promise<T> =>
    counted(() => {
      opened()
      return work(mount.driver!)
    })() as Promise<T>
  mount.storage = {
    ...Object.fromEntries(methods),
    watch: (callback: StorageListener) => {
      // a mount that has not opened has no driver that could report other processes; one that cannot open yet, as in a
      // module read before the config is there, takes the listener along when a call opens it
      try {
        if (!mount.retired) opened()
      } catch {}
      return watchDriver(mount.watched, callback)
    },
  } as unknown as Storage
  onClearBelow(
    mount.storage,
    counted((key: string) => clearBelow(opened(), key)!),
  )
  return mount
}

const settled = (mount: Mount): Promise<void> =>
  mount.active === 0 ? Promise.resolve() : new Promise((resolve) => mount.idle.push(resolve))

function disposeOnce(driver: StorageDriver): Promise<void> {
  let disposal = disposals.get(driver)
  if (!disposal) disposals.set(driver, (disposal = Promise.resolve().then(() => driver.dispose?.())))
  return disposal
}

/** Refuses new calls on `mount`, waits for those in flight, then disposes its driver unless a live mount still uses it; the drain awaits it. */
function retire(mount: Mount): Promise<void> {
  mount.retired = true
  retiring.add(mount)
  const release = settled(mount).then(async () => {
    retiring.delete(mount)
    const driver = mount.driver
    if (!driver?.dispose) return
    for (const other of [...mounts.values(), ...retiring]) if (other.driver === driver) return
    await disposeOnce(driver)
  })
  const tracked = release.catch(() => {})
  releases.add(tracked)
  void tracked.then(() => releases.delete(tracked))
  return release
}

/** Mounts `driver` as `name`; a mount it replaces is retired and its driver disposed once its calls in flight settle. */
export function mountStorage(name: string, driver: StorageDriver): Storage {
  return mountWith(
    name,
    mountOf(name, () => ({ driver }), driver),
  )
}

function mountWith(name: string, mount: Mount): Storage {
  const previous = mounts.get(name)
  mounts.set(name, mount)
  if (previous) moveWatchers(previous.watched, mount.watched)
  if (previous) {
    retire(previous).catch((error) =>
      useLogger()
        .child({ name: "hamur" })
        .error(error, `storage ${JSON.stringify(name)}: disposing the replaced driver failed`),
    )
  }
  return mount.storage
}

const MIN_ENCRYPT_KEY = 32
const MAX_ENCRYPT_KEYS = 8

function resolveSecrets(name: string, value: unknown, path: string): unknown {
  if (isEnvRef(value)) {
    const read = envValue(value["~env"])
    if (read === undefined)
      throw new DiagnosticError(HAMUR_E2222, {
        where: `storage ${JSON.stringify(name)} option ${path}`,
        name: JSON.stringify(value["~env"]),
      })
    return read
  }
  if (Array.isArray(value)) return value.map((item, index) => resolveSecrets(name, item, `${path}.${index}`))
  if (isPlainObject(value))
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, resolveSecrets(name, item, path ? `${path}.${key}` : key)]),
    )
  return value
}

function encryptKeys(name: string, encrypt: unknown): string[] {
  if (!isEnvRef(encrypt)) throw new DiagnosticError(HAMUR_E2225, { name: JSON.stringify(name) })
  const key = JSON.stringify(encrypt["~env"])
  const value = envValue(encrypt["~env"])
  const list: unknown[] = typeof value === "string" ? [value] : Array.isArray(value) ? value : []
  if (list.length > MAX_ENCRYPT_KEYS)
    throw new DiagnosticError(HAMUR_E2226, {
      name: JSON.stringify(name),
      max: MAX_ENCRYPT_KEYS,
      key,
      count: list.length,
    })
  if (!list.length || !list.every((entry) => typeof entry === "string" && entry.length >= MIN_ENCRYPT_KEY)) {
    throw new DiagnosticError(HAMUR_E2227, { name: JSON.stringify(name), key, min: MIN_ENCRYPT_KEY })
  }
  return list as string[]
}

/** Mounts a configured mount whose options read the env; at its first use the `env("NAME")` options resolve, `create` makes the driver and `encrypt` seals it. */
export function mountConfigured(
  name: string,
  { encrypt, ...options }: Record<string, unknown>,
  create: (options: Record<string, unknown>) => StorageDriver,
): Storage {
  let warned = false
  const failed = (key: string) => {
    if (warned) return
    warned = true
    useLogger()
      .child({ name: "hamur" })
      .warn(
        `storage ${JSON.stringify(name)}: the value of ${JSON.stringify(key)} does not open with env ${JSON.stringify((encrypt as { "~env": string })["~env"])}; it reads as undefined`,
      )
  }
  return mountWith(
    name,
    mountOf(name, () => {
      const layer = layerWithEncrypt(options)
      if (layer !== undefined) throw new DiagnosticError(HAMUR_E2228, { name: JSON.stringify(name), layer })
      const passwords = encrypt === undefined ? undefined : encryptKeys(name, encrypt)
      const driver = create(resolveSecrets(name, options, "") as Record<string, unknown>)
      if (!passwords) return { driver }
      if (fileDrivers.has(driver)) {
        void Promise.resolve(driver.dispose?.()).catch(() => {})
        throw new DiagnosticError(HAMUR_E2229, { name: JSON.stringify(name), driver: names.get(driver) ?? "custom" })
      }
      const storage = encryptedDriver(name, driver, passwords, failed)
      const named = names.get(driver)
      return { driver, storage: named === undefined ? storage : namedDriver(named, storage) }
    }),
  )
}

/** Removes the mount `name`, waits for its calls in flight and disposes its driver; `useStorage(name)` then gets the build's default for it or a fresh memory mount. */
export async function unmountStorage(name: string): Promise<void> {
  const mount = mounts.get(name)
  if (!mount) return
  mounts.delete(name)
  await retire(mount)
}

/** At drain, retires every mount, waits for their calls in flight and for the disposals of replaced mounts, and disposes each driver once. */
export async function disposeStorage(): Promise<void> {
  const all = [...mounts.values()]
  mounts.clear()
  const released = all.map(retire)
  await Promise.all([...releases])
  await Promise.all(released)
}

/** Types a driver factory, `(options, mount) => StorageDriver`, the default export of the file a `hamur/storage` `defineStorageDriver` names, and gives it back as it is. */
export function implementStorageDriver<F extends (options: never, mount: string) => StorageDriver>(factory: F): F {
  if (typeof factory !== "function") throw new DiagnosticError(HAMUR_E2230, {})
  return factory
}

/** Mounts a storage that is not `createStorage(driver)` as it is, such as the server assets. */
export function setStorage(name: string, storage: Storage, driver?: StorageDriver): void {
  const previous = mounts.get(name)
  const mount: Mount = { storage, active: 0, retired: false, idle: [], watched: driver ?? ({} as StorageDriver) }
  if (driver) {
    const counted = countedCalls(name, mount)
    mount.driver = driver
    mount.enter = <T>(work: (driver: StorageDriver) => Promise<T>): Promise<T> =>
      counted(() => work(driver))() as Promise<T>
  }
  mounts.set(name, mount)
  if (previous) void retire(previous).catch(() => {})
}

/** The live factory mount, with the original operation and the built-in payload codec. */
function implicitMemory(name: string, method: "getItem" | "getItems" | "setItem") {
  const mount = mounts.get(name)
  const memory = mount?.implicit
  if (!memory || mount.retired || mount.sealed !== false || !mount.driver || activeTrace()?.span) return
  if (ambientPayloadTypes() || transport.reducers.size || transport.revivers.size) return
  if (Object.getOwnPropertyDescriptor(mount.storage, method)?.value !== memory.methods[method]) return
  if (Object.getOwnPropertyDescriptor(mount.driver, "getItem")?.value !== memory.driverRead) return
  if (method === "getItems" && "getItems" in mount.driver) return
  if (
    method === "setItem" &&
    (Object.getOwnPropertyDescriptor(mount.driver, "setItem")?.value !== memory.driverWrite ||
      Object.getOwnPropertyDescriptor(mount.driver, "increment")?.value !== memory.increment)
  )
    return
  return memory.store
}

/** A raw value or a batch spanning more than one wave needs the ordinary storage reader. */
export function memoryValues(name: string, keys: string[]): (number | MemoryResponse | undefined)[] | undefined {
  if (keys.length > BATCH_CONCURRENCY) return
  const store = implicitMemory(name, "getItems")
  if (!store) return
  const values = []
  for (const key of keys.map(itemKey)) {
    const value = store.read(key)
    if (value === null) return
    values.push(value)
  }
  return values
}

export function memoryResponse(name: string, key: string, storage?: Storage): MemoryResponse | undefined {
  if (storage && mounts.get(name)?.storage !== storage) return
  const store = implicitMemory(name, "getItem")
  if (!store) return
  const value = store.read(itemKey(key))
  if (value && typeof value === "object") return value
}

export function writeMemoryResponse(name: string, key: string, entry: MemoryResponse, options?: SetItemOptions) {
  const store = implicitMemory(name, "setItem")
  if (!store) return
  return mounts.get(name)!.enter!(async (driver) => {
    const normalized = itemKey(key)
    const expires = expiry(options)
    await writeWithMeta(driver, normalized, store.write(normalized, entry, expires), expires)
    announce(driver, "update", normalized)
  })
}

const DEFAULT_CACHE_MAX = 10_000
const DEFAULT_CACHE_MAX_BYTES = 104_857_600

const defaults = new Map<string, () => StorageDriver>()
const warnedInMemory = new Set<string>()

/** The build's driver for a mount the config does not name, made when `useStorage(name)` first needs it. */
export function defaultStorage(name: string, create: () => StorageDriver): void {
  defaults.set(name, create)
}

const missingHints = new Map<string, string>()

/** What the error of a missing mount adds when the preset gives `name` no default. */
export function noDefaultStorage(name: string, hint: string): void {
  missingHints.set(name, hint)
}

/** `undefined` when `name` is mounted or has the build's default, else the build's hint for it (`""` without one). */
export function unmountedHint(name: string): string | undefined {
  if (mounts.has(name) || defaults.has(name)) return undefined
  return missingHints.get(name) ?? ""
}

/** The names of the live mounts and of the build's defaults not yet made, sorted. */
export function storageMounts(): string[] {
  return [...new Set([...mounts.keys(), ...defaults.keys()])].sort()
}

/** True when the config, `mountStorage` or the build's default named `name`; a memory mount `useStorage` made for an unknown name does not count. */
export function namedMount(name: string): boolean {
  const mount = mounts.get(name)
  return mount ? !mount.implicit : defaults.has(name)
}

/** The memory driver of a default mount on a preset whose file system does not keep files; one `warn` per process and mount. */
export function inMemoryDefault(name: string, preset: string): StorageDriver {
  if (!warnedInMemory.has(name)) {
    warnedInMemory.add(name)
    useLogger()
      .child({ name: "hamur" })
      .warn(diagnostic(HAMUR_W2033, { quoted: JSON.stringify(name), preset, name }))
  }
  return memoryDriver()
}

export function withMountDriver<T>(name: string, work: (driver: StorageDriver) => Promise<T>): Promise<T> {
  useStorage(name)
  const mount = mounts.get(name)!
  if (!mount.enter) throw new DiagnosticError(HAMUR_E2231, { name: JSON.stringify(name) })
  return mount.enter(work)
}

/** The name of the driver mount `name` writes through (`"custom"` for one Hamur does not name), whether `encrypt` seals it and whether it `evicts` live entries, opening the mount; `undefined` when `name` has no mount and no build default. */
export async function storageMountDriver(
  name: string,
): Promise<{ driver: string; encrypt: boolean; evicts?: boolean } | undefined> {
  if (unmountedHint(name) !== undefined) return undefined
  return withMountDriver(name, async (driver) => ({
    driver: names.get(driver) ?? "custom",
    encrypt: mounts.get(name)?.sealed === true,
    ...(evictingDrivers.has(driver) ? { evicts: true } : {}),
  }))
}

/** The lease of the driver mount `name` has now, over the keys of its `Storage`; `undefined` when the driver keeps none. Opens the mount; once the mount is retired the calls reject. */
export async function mountLease(name: string): Promise<StorageLease | undefined> {
  useStorage(name)
  const { enter } = mounts.get(name)!
  const lease = await enter?.(async (driver) => leases.get(driver))
  if (!enter || !lease) return undefined
  const run = (
    operation: "acquire" | "release",
    event: StorageEvent,
    key: string,
    work: (key: string) => Promise<boolean>,
  ) =>
    traced(name, operation, () =>
      enter(async (driver) => {
        const item = itemKey(key)
        const done = await work(item)
        if (done) announce(driver, event, item)
        return done
      }),
    )
  return {
    shared: lease.shared,
    acquire: (key, holder, expires) => run("acquire", "update", key, (item) => lease.acquire(item, holder, expires)),
    release: (key, holder) => run("release", "remove", key, (item) => lease.release(item, holder)),
  }
}

/** Half the `maxBytes` of mount `name` when its driver is a `memory` one with a byte cap, else `undefined`; opens the mount. */
export async function memoryMountHalfCap(name: string): Promise<number | undefined> {
  return withMountDriver(name, async (driver) => {
    const cap = names.get(driver) === "memory" ? (driver as { maxBytes?: number }).maxBytes : undefined
    return cap === undefined ? undefined : Math.floor(cap / 2)
  })
}

/** The storage of a mount, its keys typed by `S`; a mount the config does not name is the build's default for it or in memory, and `cache` holds at most 10000 entries and 100 MB. */
export function useStorage<S extends StorageSchema = any>(name: string): Storage<S, ""> {
  const existing = mounts.get(name)
  if (existing) return existing.storage as unknown as Storage<S, "">
  const create = defaults.get(name)
  if (create) return mountStorage(name, create()) as unknown as Storage<S, "">
  const store = memoryStore(name === "cache" ? { max: DEFAULT_CACHE_MAX, maxBytes: DEFAULT_CACHE_MAX_BYTES } : {})
  const { driver } = store
  const storage = mountStorage(name, driver)
  const { getItem, getItems, setItem } = storage
  mounts.get(name)!.implicit = {
    store,
    methods: { getItem, getItems, setItem },
    driverRead: driver.getItem,
    driverWrite: driver.setItem,
    increment: driver.increment,
  }
  return storage as unknown as Storage<S, "">
}
