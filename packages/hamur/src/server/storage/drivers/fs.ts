import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172, HAMUR_E2173, HAMUR_E2194, HAMUR_E2208 } from "../../../shared/diagnostics/texts/server.ts"
import { createHash } from "node:crypto"
import { mkdirSync, watch, type FSWatcher } from "node:fs"
import { link, mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"
import { HEADER_MAX } from "../envelope.ts"
import {
  inProcessLease,
  leasedDriver,
  namedDriver,
  readOnlyError,
  type StorageDriver,
  type StorageEvent,
  type StorageMeta,
} from "../index.ts"
import { globMatcher } from "../glob.ts"
import { underPrefix } from "../keys.ts"
import { replaceFile } from "../replace-file.ts"

export interface FsDriverOptions {
  /** Directory of the mount, resolved against the working directory. */
  base: string
  /** A write, a removal or `clear` throws `TypeError: storage "<mount>" is read-only`. */
  readOnly?: boolean
  /** `clear` does nothing. */
  noClear?: boolean
  /** Glob patterns, matched against the key with `:` read as `/`, whose keys `getKeys` leaves out. */
  ignore?: string[]
}

/** Set by the build for a default it owns (the session store), never from a mount's config. */
export interface FsDriverInternals {
  /** Directories `0700` and files `0600`. */
  private?: boolean
  /** Removes expired files when the driver is made and then, on a write, at most once per this many ms; at most `SWEEP_MAX` files a sweep. */
  sweepEveryMs?: number
  beforeSweepRename?: () => Promise<void>
}

/** Most expired files one sweep removes. */
export const SWEEP_MAX = 1000

const SUFFIX = ".data"
const NEWLINE = 10
const DEBOUNCE_MS = 50
const ABSENT = "-"
const KNOWN_TTL_MS = 10_000

/** On Windows, `new URL(path, import.meta.url).pathname` gives `/C:/dir`, which `resolve` would read as `dir` of the current drive's `C:` folder. */
export const driveBase = (base: string, platform: NodeJS.Platform = process.platform): string =>
  platform === "win32" && /^\/[A-Za-z]:[\\/]/.test(base) ? base.slice(1) : base

const digest = (bytes: Uint8Array) => createHash("sha1").update(bytes).digest("base64")

const exists = (file: string) =>
  stat(file).then(
    (info) => info.isFile(),
    () => false,
  )

function ignoreMatcher(patterns: string[]): (key: string) => boolean {
  const matchers = patterns.map(globMatcher)
  return (key) => {
    const name = key.replaceAll(":", "/")
    return matchers.some((matches) => matches(name))
  }
}

const encodeSegment = (segment: string) => encodeURIComponent(segment).replace(/\./g, "%2E").replace(/\*/g, "%2A")

/**
 * One file per key: `a:b:c` → `<base>/a/b/c.data`. Segments are percent-encoded with `.` too, so no segment is
 * `.`/`..` and a file never collides with a directory. A file is `<expires ms or 0>\n<bytes>`.
 */
export function fsDriver(options: FsDriverOptions, mount = "fs", internals: FsDriverInternals = {}): StorageDriver {
  if (!options || typeof options.base !== "string" || !options.base)
    throw new DiagnosticError(HAMUR_E2172, { driver: "fs", option: 'a "base" directory' })
  const { readOnly = false, noClear = false, ignore = [] } = options
  if (!Array.isArray(ignore) || ignore.some((pattern) => typeof pattern !== "string"))
    throw new DiagnosticError(HAMUR_E2173, { driver: "fs", option: '"ignore"', kind: "a list of glob patterns" })
  const base = resolve(driveBase(options.base))
  const dirMode = internals.private ? 0o700 : undefined
  const fileMode = internals.private ? 0o600 : undefined
  const ignored = ignoreMatcher(ignore)
  const writable = () => {
    if (readOnly) throw readOnlyError(`storage ${JSON.stringify(mount)} is read-only`)
  }

  const fileOf = (key: string): string => {
    const segments = key.split(":").map(encodeSegment)
    const file = join(base, ...segments.slice(0, -1), `${segments[segments.length - 1]}${SUFFIX}`)
    if (!file.startsWith(base + sep)) throw new DiagnosticError(HAMUR_E2208, { key: JSON.stringify(key) })
    return file
  }
  const dirOf = (prefix: string): string => (prefix ? join(base, ...prefix.split(":").map(encodeSegment)) : base)

  async function read(key: string): Promise<Uint8Array | undefined> {
    const file = fileOf(key)
    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await readFile(file))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
      throw error
    }
    const found = header(file, bytes)
    return found && bytes.slice(found.end + 1)
  }

  /** The header's end and expiry time, or `undefined` when the item has expired. */
  function header(file: string, bytes: Uint8Array): { end: number; expires: number } | undefined {
    const end = bytes.indexOf(NEWLINE)
    const expires = Number(new TextDecoder().decode(bytes.subarray(0, end)))
    if (end === -1 || !Number.isFinite(expires)) throw new DiagnosticError(HAMUR_E2194, { file })
    return expires !== 0 && expires <= Date.now() ? undefined : { end, expires }
  }

  async function meta(key: string): Promise<StorageMeta | undefined> {
    const file = fileOf(key)
    let handle
    try {
      handle = await open(file, "r")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
      throw error
    }
    try {
      const info = await handle.stat()
      const { bytesRead, buffer } = await handle.read(new Uint8Array(HEADER_MAX), 0, HEADER_MAX, 0)
      const found = header(file, buffer.subarray(0, bytesRead))
      if (!found) return undefined
      return {
        mtime: info.mtime,
        size: info.size - found.end - 1,
        ...(found.expires === 0 ? {} : { expires: found.expires }),
      }
    } finally {
      await handle.close()
    }
  }

  const watchers = new Set<{ close: () => void }>()
  const known = new Map<string, { hash: string; at: number }>()

  const remember = (file: string, hash: string) => {
    const now = Date.now()
    for (const [other, entry] of known) {
      if (now - entry.at < KNOWN_TTL_MS) break
      known.delete(other)
    }
    known.delete(file)
    known.set(file, { hash, at: now })
  }

  const readHead = async (file: string): Promise<Uint8Array | undefined> => {
    const handle = await open(file, "r").catch(() => undefined)
    if (!handle) return undefined
    try {
      const { bytesRead, buffer } = await handle.read(new Uint8Array(HEADER_MAX), 0, HEADER_MAX, 0)
      return buffer.subarray(0, bytesRead)
    } finally {
      await handle.close()
    }
  }

  const bytesOf = (file: string) =>
    readFile(file).then(
      (bytes) => bytes as Uint8Array,
      () => undefined,
    )

  const removeFile = async (file: string) => {
    if (watchers.size) remember(file, ABSENT)
    try {
      await rm(file)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
      known.delete(file)
    }
  }

  const keyOfFile = (name: string): string | undefined => {
    if (!name.endsWith(SUFFIX)) return undefined
    try {
      return name.slice(0, -SUFFIX.length).split(sep).map(decodeURIComponent).join(":")
    } catch {
      return undefined
    }
  }

  async function changes(names: Set<string>): Promise<Map<string, StorageEvent>> {
    const found = new Map<string, StorageEvent>()
    for (const name of names) {
      const key = keyOfFile(name)
      if (key === undefined) continue
      const item = key.replace(/\$+$/, "")
      if (!item || ignored(item)) continue
      const file = join(base, name)
      const bytes = await bytesOf(file)
      const hash = bytes ? digest(bytes) : ABSENT
      const last = known.get(file)
      if (last && last.hash === hash && Date.now() - last.at < KNOWN_TTL_MS) continue
      remember(file, hash)
      found.set(key, bytes ? "update" : "remove")
    }
    for (const key of [...found.keys()]) {
      const item = key.replace(/\$+$/, "")
      if (item !== key && found.has(item)) found.delete(key)
    }
    return found
  }

  async function walk(dir: string): Promise<string[]> {
    let names: string[]
    try {
      names = (await readdir(dir, { recursive: true })) as string[]
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT" || (error as NodeJS.ErrnoException).code === "ENOTDIR")
        return []
      throw error
    }
    const keys: string[] = []
    for (const name of names) {
      if (!name.endsWith(SUFFIX)) continue
      try {
        keys.push(relative(base, join(dir, name)).slice(0, -SUFFIX.length).split(sep).map(decodeURIComponent).join(":"))
      } catch {}
    }
    return keys
  }

  async function keysUnder(prefix: string): Promise<string[]> {
    const found = new Set(await walk(dirOf(prefix)))
    if (prefix && !prefix.endsWith(":") && (await exists(fileOf(prefix)))) found.add(prefix)
    return [...found].filter((key) => underPrefix(key, prefix)).sort()
  }

  async function expired(file: string): Promise<boolean> {
    const head = await readHead(file)
    if (!head) return false
    const end = head.indexOf(NEWLINE)
    const expires = Number(new TextDecoder().decode(head.subarray(0, end)))
    return end !== -1 && Number.isFinite(expires) && expires !== 0 && expires <= Date.now()
  }

  async function restore(temp: string, file: string): Promise<void> {
    try {
      await link(temp, file)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === "EPERM" || code === "ENOTSUP") {
        if (!(await exists(file))) return rename(temp, file)
      } else if (code !== "EEXIST") throw error
    }
    await rm(temp)
  }

  let swept = -Infinity
  let sweeping: Promise<void> | undefined
  /** The bounded removal of expired files, in the background; a failure waits for the next interval. */
  function sweep(): void {
    const every = internals.sweepEveryMs
    if (every === undefined || sweeping || Date.now() - swept < every) return
    swept = Date.now()
    sweeping = (async () => {
      let removed = 0
      for (const key of await walk(base)) {
        if (removed >= SWEEP_MAX) break
        const file = fileOf(key)
        if (!(await expired(file))) continue
        await internals.beforeSweepRename?.()
        const temp = join(dirname(file), `.${crypto.randomUUID()}.tmp`)
        try {
          await rename(file, temp)
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === "ENOENT") continue
          throw error
        }
        // A writer may have replaced the file between the first read and the rename.
        if (!(await expired(temp))) {
          await restore(temp, file)
          continue
        }
        if (watchers.size) remember(file, ABSENT)
        await rm(temp)
        removed++
      }
    })()
      .catch(() => {})
      .finally(() => (sweeping = undefined))
  }
  sweep()

  const driver: StorageDriver = namedDriver("fs", {
    getItem: read,
    async setItem(key, value, expires) {
      writable()
      const file = fileOf(key)
      await mkdir(dirname(file), { recursive: true, mode: dirMode })
      const header = new TextEncoder().encode(`${expires ?? 0}\n`)
      const bytes = new Uint8Array(header.length + value.length)
      bytes.set(header)
      bytes.set(value, header.length)
      const temp = join(dirname(file), `.${crypto.randomUUID()}.tmp`)
      if (watchers.size) remember(file, digest(bytes))
      try {
        await writeFile(temp, bytes, { mode: fileMode })
        await replaceFile(temp, file, bytes)
      } catch (error) {
        known.delete(file)
        await rm(temp, { force: true }).catch(() => {})
        throw error
      }
      sweep()
    },
    async hasItem(key) {
      return (await read(key)) !== undefined
    },
    async removeItem(key) {
      writable()
      await removeFile(fileOf(key))
    },
    async getKeys(prefix) {
      const keys: string[] = []
      for (const key of await keysUnder(prefix))
        if ((key.endsWith("$") || !ignored(key)) && (await read(key)) !== undefined) keys.push(key)
      return keys
    },
    async clear(prefix) {
      writable()
      if (noClear) return
      for (const key of await keysUnder(prefix)) await removeFile(fileOf(key))
    },
    getMeta: meta,
    watch(callback) {
      if (!readOnly) mkdirSync(base, { recursive: true })
      const pending = new Set<string>()
      let timer: ReturnType<typeof setTimeout> | undefined
      let watcher: FSWatcher | undefined = watch(base, { recursive: true }, (_event, name) => {
        if (name == null) return
        pending.add(name.toString())
        timer ??= setTimeout(flush, DEBOUNCE_MS)
      })
      const handle = { close: () => stop() }
      const stop = () => {
        if (!watcher) return
        watcher.close()
        watcher = undefined
        clearTimeout(timer)
        timer = undefined
        pending.clear()
        watchers.delete(handle)
        if (!watchers.size) known.clear()
      }
      let queue: Promise<void> = Promise.resolve()
      const flush = () => {
        timer = undefined
        const names = new Set(pending)
        pending.clear()
        queue = queue
          .then(async () => {
            const found = await changes(names)
            if (!watcher) return
            for (const [key, event] of found) callback(event, key)
          })
          .catch(() => {})
      }
      watcher.on("error", stop)
      watchers.add(handle)
      return stop
    },
    async dispose() {
      for (const handle of [...watchers]) handle.close()
      await sweeping
    },
  })
  return leasedDriver(driver, inProcessLease(driver))
}

export default fsDriver
