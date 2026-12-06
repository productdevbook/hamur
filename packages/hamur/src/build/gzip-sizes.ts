import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import type { HamurContext } from "./context.ts"
import { buildLogger } from "../log/index.ts"

export const SIZE_MEMO_VERSION = 1
export const SIZE_MEMO_LIMIT = 200_000

/** A file's content key and the gzip size of its bytes. */
export interface Keyed {
  key: string
  gzip: number
}

export interface FileStat {
  size: number
  mtimeNs: bigint
}

export type GzipInit = { keys: Record<string, number> }
export type GzipRequest = { id: number; paths: string[] }
export type GzipReply = { id: number; results?: Keyed[]; gzipped?: number; error?: string }

/** Below this many files, starting workers costs more than measuring on the main thread. */
const POOL_THRESHOLD = 256
const BATCH = 128
const MAX_WORKERS = 16
const STAT_BATCH = 256
const WORKER_URL = new URL("./gzip-worker.ts", import.meta.url).href

export const contentKey = (bytes: Uint8Array): string =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 32)

const gzipLength = (bytes: Uint8Array): number => Bun.gzipSync(bytes as Uint8Array<ArrayBuffer>).length

/** Reads a file, hashes it and gzips it only when `known` lacks its key; a gzipped size is added to `known`. */
export async function keyAndGzip(
  path: string,
  known: Map<string, number>,
  gzip: (bytes: Uint8Array) => number = gzipLength,
): Promise<Keyed & { miss: boolean }> {
  const bytes = await Bun.file(path).bytes()
  const key = contentKey(bytes)
  let size = known.get(key)
  const miss = size === undefined
  if (size === undefined) {
    size = gzip(bytes)
    known.set(key, size)
  }
  return { key, gzip: size, miss }
}

/** The size and modification time of each path, in the order given; a missing file rejects. */
export async function statFiles(paths: string[]): Promise<FileStat[]> {
  const stats: FileStat[] = new Array(paths.length)
  for (let at = 0; at < paths.length; at += STAT_BATCH) {
    await Promise.all(
      paths.slice(at, at + STAT_BATCH).map(async (path, i) => {
        const found = await stat(path, { bigint: true })
        stats[at + i] = { size: Number(found.size), mtimeNs: found.mtimeNs }
      }),
    )
  }
  return stats
}

export interface SizeMeterOptions {
  file: string
  /** The path the log lines name; `file` when omitted. */
  shown?: string
  bun?: string
  gzip?: (bytes: Uint8Array) => number
  limit?: number
  threshold?: number
  debug?: (message: string) => void
  warn?: (message: string) => void
}

export interface SizeMeter {
  /** Files gzipped (not found in the memo) so far in this build. */
  readonly gzipped: number
  /** The gzip size of each path, in the order given; a file measured earlier in the build with the same size and time is not read again. */
  gzip(paths: string[], stats?: FileStat[]): Promise<number[]>
  /** Writes the memo: this build's entries first, then the stored ones it did not use. A no-op before the first `gzip`. */
  save(): Promise<void>
}

export const sizeMemoFile = (cacheDir: string): string => join(cacheDir, "build", "memo", "sizes.json")

export function createSizeMeter(options: SizeMeterOptions): SizeMeter {
  const { file, shown = file, limit = SIZE_MEMO_LIMIT, threshold = POOL_THRESHOLD } = options
  const bun = options.bun ?? `${Bun.version}+${Bun.revision}`
  const debug = options.debug ?? (() => {})
  const warn = options.warn ?? (() => {})
  let stored: Map<string, number> | undefined
  const used = new Map<string, number>()
  const seen = new Map<string, FileStat & { gzip: number }>()
  let gzipped = 0

  const load = async (): Promise<Map<string, number>> => {
    const empty = (reason: string) => {
      debug(`Size memo: ${shown} ${reason}; every file is measured`)
      return new Map<string, number>()
    }
    const memo = Bun.file(file)
    if (!(await memo.exists())) return empty("is missing")
    let parsed: unknown
    try {
      parsed = JSON.parse(await memo.text())
    } catch {
      return empty("is not JSON")
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return empty("is not JSON")
    const { version, bun: written, gzip } = parsed as Record<string, unknown>
    if (version !== SIZE_MEMO_VERSION) return empty("is of another version")
    if (written !== bun) return empty(`was written by bun ${String(written)}`)
    if (typeof gzip !== "object" || gzip === null || Array.isArray(gzip)) return empty("is not JSON")
    const entries = Object.entries(gzip).filter((entry): entry is [string, number] => typeof entry[1] === "number")
    return new Map(entries)
  }

  const measure = async (paths: string[], known: Map<string, number>): Promise<Keyed[]> => {
    const count = Math.min(navigator.hardwareConcurrency || 1, MAX_WORKERS, Math.ceil(paths.length / BATCH))
    if (options.gzip || paths.length < threshold || count < 2) {
      const results: Keyed[] = []
      for (const path of paths) {
        const { key, gzip, miss } = await keyAndGzip(path, known, options.gzip)
        if (miss) gzipped++
        results.push({ key, gzip })
      }
      return results
    }
    const results: Keyed[] = new Array(paths.length)
    const workers: Worker[] = []
    const keys = Object.fromEntries(known)
    try {
      await new Promise<void>((resolve, reject) => {
        let next = 0
        let pending = 0
        const give = (worker: Worker) => {
          if (next >= paths.length) {
            if (pending === 0) resolve()
            return
          }
          const id = next
          next = Math.min(next + BATCH, paths.length)
          pending++
          worker.postMessage({ id, paths: paths.slice(id, next) } satisfies GzipRequest)
        }
        for (let index = 0; index < count; index++) {
          const worker = new Worker(WORKER_URL)
          workers.push(worker)
          worker.addEventListener("message", (event: MessageEvent<GzipReply>) => {
            const { id, results: batch, gzipped: misses, error } = event.data
            if (error !== undefined || !batch) return reject(new Error(error))
            pending--
            gzipped += misses ?? 0
            for (let i = 0; i < batch.length; i++) results[id + i] = batch[i]!
            give(worker)
          })
          worker.addEventListener("error", (event: ErrorEvent) => reject(new Error(event.message)))
          worker.postMessage({ keys } satisfies GzipInit)
          give(worker)
        }
      })
    } finally {
      for (const worker of workers) worker.terminate()
    }
    for (const { key, gzip } of results) known.set(key, gzip)
    return results
  }

  return {
    get gzipped() {
      return gzipped
    },
    async gzip(paths, given) {
      stored ??= await load()
      const stats = given ?? (await statFiles(paths))
      const sizes: number[] = new Array(paths.length)
      const missing: number[] = []
      paths.forEach((path, i) => {
        const before = seen.get(path)
        if (before && before.size === stats[i]!.size && before.mtimeNs === stats[i]!.mtimeNs) sizes[i] = before.gzip
        else missing.push(i)
      })
      const results = await measure(
        missing.map((i) => paths[i]!),
        stored,
      )
      missing.forEach((i, at) => {
        const { key, gzip } = results[at]!
        sizes[i] = gzip
        used.set(key, gzip)
        seen.set(paths[i]!, { ...stats[i]!, gzip })
      })
      return sizes
    },
    async save() {
      if (!stored) return
      const gzip = new Map<string, number>()
      for (const [key, size] of used) if (gzip.size < limit) gzip.set(key, size)
      for (const [key, size] of stored) if (gzip.size < limit && !gzip.has(key)) gzip.set(key, size)
      const temporary = `${file}.${process.pid}.tmp`
      try {
        await mkdir(dirname(file), { recursive: true })
        await writeFile(temporary, JSON.stringify({ version: SIZE_MEMO_VERSION, bun, gzip: Object.fromEntries(gzip) }))
        await rename(temporary, file)
      } catch (error) {
        await rm(temporary, { force: true }).catch(() => {})
        warn(`Size memo: not stored (${error instanceof Error ? error.message : String(error)})`)
      }
    },
  }
}

const meters = new WeakMap<HamurContext, SizeMeter>()

/** The size meter of this build: `clientSizes` and the size table share it, so a file is measured once. */
export function sizeMeter(hamur: HamurContext): SizeMeter {
  let meter = meters.get(hamur)
  if (!meter) {
    const { cacheDir, rootDir } = hamur.options
    const file = sizeMemoFile(cacheDir)
    const log = buildLogger("hamur")
    meter = createSizeMeter({
      file,
      shown: relative(rootDir, file).split("\\").join("/"),
      debug: (message) => log.debug(message),
      warn: (message) => log.warn(message),
    })
    meters.set(hamur, meter)
  }
  return meter
}
