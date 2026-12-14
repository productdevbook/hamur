import { mkdir, readdir, rm, stat, utimes, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import { buildLogger } from "../log/index.ts"
import { replaceFile } from "../server/storage/replace-file.ts"
import { canonical } from "./build-cache.ts"
import type { HamurContext } from "./context.ts"
import type { BuildTrace, TraceArgs } from "./trace.ts"

/** A per-file build step whose result is kept by `memoKey`; `version` is raised by the change that makes it return other bytes for the same inputs. */
export interface MemoStep {
  name: "sizes" | "minify" | "compress"
  version: number
}

/** A stored result: its parts in order, or `smaller: false` with none for a compression that was not smaller. */
export interface MemoEntry {
  parts: Uint8Array[]
  smaller?: false
}

/** The bytes all entries may hold before `memo-evict` runs. */
export const MEMO_LIMIT = 1024 ** 3
/** What `memo-evict` leaves. */
export const MEMO_FLOOR = 768 * 1024 ** 2

const HEADER = "hamur-memo 1"
const ENTRY_STEPS = ["minify", "compress"] as const
const TOUCH_AGE = 60 * 60 * 1000
const STAT_BATCH = 256

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const memoDir = (cacheDir: string): string => join(cacheDir, "build", "memo")

/** The first 32 hex of the SHA-256 of the step, Bun, the options and each input with its length in front. */
export function memoKey(
  step: MemoStep,
  options: unknown,
  inputs: ReadonlyArray<string | Uint8Array>,
  bun = `${Bun.version}+${Bun.revision}`,
): string {
  const hasher = new Bun.CryptoHasher("sha256")
  hasher.update(`hamur-memo\n${step.name}\n${step.version}\n${bun}\n${canonical(options)}\n`)
  for (const input of inputs) {
    const bytes = typeof input === "string" ? encoder.encode(input) : input
    hasher.update(`${bytes.length}\n`)
    hasher.update(bytes)
  }
  return hasher.digest("hex").slice(0, 32)
}

interface Header {
  step: string
  version: number
  key: string
  parts: Array<[number, number]>
  smaller?: false
}

function isHeader(value: unknown): value is Header {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const { step, version, key, parts, smaller } = value as Record<string, unknown>
  return (
    typeof step === "string" &&
    typeof version === "number" &&
    typeof key === "string" &&
    (smaller === undefined || smaller === false) &&
    Array.isArray(parts) &&
    parts.every(
      (part) =>
        Array.isArray(part) &&
        part.length === 2 &&
        Number.isInteger(part[0]) &&
        part[0] >= 0 &&
        Number.isInteger(part[1]),
    )
  )
}

/** An entry's file: line 1 `hamur-memo 1`, line 2 its JSON header, then its parts. */
export function encodeEntry(step: MemoStep, key: string, entry: MemoEntry): Uint8Array {
  const header: Header = {
    step: step.name,
    version: step.version,
    key,
    parts: entry.parts.map((part) => [part.length, Bun.hash.crc32(part)]),
    ...(entry.smaller === false ? { smaller: false as const } : {}),
  }
  return Buffer.concat([encoder.encode(`${HEADER}\n${JSON.stringify(header)}\n`), ...entry.parts])
}

/** The entry an entry file holds, or why it is refused. */
export function decodeEntry(bytes: Uint8Array, step: MemoStep, key: string): MemoEntry | string {
  const first = bytes.indexOf(10)
  if (first === -1 || decoder.decode(bytes.subarray(0, first)) !== HEADER) return "has no header"
  const second = bytes.indexOf(10, first + 1)
  if (second === -1) return "has no header"
  let header: unknown
  try {
    header = JSON.parse(decoder.decode(bytes.subarray(first + 1, second)))
  } catch {
    return "has no header"
  }
  if (!isHeader(header)) return "has no header"
  if (header.step !== step.name || header.version !== step.version) return "is of another step or version"
  if (header.key !== key) return "holds another key"
  const body = bytes.subarray(second + 1)
  const total = header.parts.reduce((sum, [length]) => sum + length, 0)
  if (body.length < total) return "is cut short"
  if (body.length > total) return "fails its checksum"
  const parts: Uint8Array[] = []
  let at = 0
  for (const [length, crc] of header.parts) {
    const part = body.subarray(at, at + length)
    if (Bun.hash.crc32(part) !== crc) return "fails its checksum"
    parts.push(part)
    at += length
  }
  return { parts, ...(header.smaller === false ? { smaller: false as const } : {}) }
}

export interface ContentMemoOptions {
  /** `<cacheDir>/build/memo`. */
  dir: string
  /** The directory the `debug` lines name paths from: `cacheDir`. */
  from: string
  /** This build's start in ms since the epoch: `memo-evict` keeps every entry touched since. */
  started?: number
  limit?: number
  floor?: number
  now?: () => number
  debug?: (message: string) => void
  warn?: (message: string) => void
  /** Moves a written temporary file onto its key; `replaceFile` by default. */
  replace?: (from: string, to: string, data: Uint8Array) => Promise<void>
}

export interface ContentMemo {
  /** The stored result of `key`, or `undefined`; a damaged entry is removed and is a miss. */
  get(step: MemoStep, key: string): Promise<MemoEntry | undefined>
  /** Stores a result under a temporary name and renames it onto its key; a failure warns once per build. */
  set(step: MemoStep, key: string, entry: MemoEntry): Promise<void>
  /** Lookups of `step` so far: `get` calls that found an entry and those that did not. */
  counts(step: MemoStep["name"]): { hits: number; misses: number }
  /** Adds this build's bytes to `usage.json` and, past the limit, runs `memo-evict`. */
  finish(trace?: BuildTrace): Promise<void>
}

export function createContentMemo(options: ContentMemoOptions): ContentMemo {
  const { dir, from, limit = MEMO_LIMIT, floor = MEMO_FLOOR, now = Date.now, replace = replaceFile } = options
  let started = options.started ?? now()
  const debug = options.debug ?? (() => {})
  const warn = options.warn ?? (() => {})
  const counts = new Map<string, { hits: number; misses: number }>()
  const usage = join(dir, "usage.json")
  let written = 0
  let counter = 0
  const used = new Set<string>()
  let warned = false

  const pathOf = (step: MemoStep["name"], key: string) => join(dir, step, key.slice(0, 2), key)
  const countOf = (step: string) => {
    let count = counts.get(step)
    if (!count) counts.set(step, (count = { hits: 0, misses: 0 }))
    return count
  }
  const failed = (error: unknown) => {
    if (warned) return
    warned = true
    warn(`Memo: not stored (${error instanceof Error ? error.message : String(error)})`)
  }
  const store = async (file: string, data: Uint8Array): Promise<boolean> => {
    const temporary = `${file}.${process.pid}.${++counter}.${crypto.randomUUID()}.tmp`
    try {
      await mkdir(dirname(file), { recursive: true })
      await writeFile(temporary, data)
      await replace(temporary, file, data)
      return true
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => {})
      failed(error)
      return false
    }
  }

  const readUsage = async (): Promise<number> => {
    try {
      const { bytes } = (await Bun.file(usage).json()) as { bytes?: unknown }
      return typeof bytes === "number" && Number.isFinite(bytes) && bytes >= 0 ? bytes : 0
    } catch {
      return 0
    }
  }

  const evict = async (): Promise<{ removed: number; bytes: number }> => {
    const paths: string[] = []
    for (const step of ENTRY_STEPS)
      for (const group of await readdir(join(dir, step)).catch(() => [] as string[]))
        for (const name of await readdir(join(dir, step, group)).catch(() => [] as string[]))
          paths.push(join(dir, step, group, name))
    const entries: Array<{ path: string; size: number; mtime: number }> = []
    for (let at = 0; at < paths.length; at += STAT_BATCH)
      await Promise.all(
        paths.slice(at, at + STAT_BATCH).map(async (path) => {
          const found = await stat(path).catch(() => undefined)
          if (found?.isFile()) entries.push({ path, size: found.size, mtime: found.mtimeMs })
        }),
      )
    let bytes = entries.reduce((sum, entry) => sum + entry.size, 0)
    let removed = 0
    // A file system that keeps whole seconds can date an entry written in this build's first second before the start.
    const kept = Math.floor(started / 1000) * 1000
    for (const entry of entries.sort((a, b) => a.mtime - b.mtime)) {
      if (bytes <= floor || entry.mtime >= kept) break
      if (used.has(entry.path)) continue
      try {
        await rm(entry.path)
        bytes -= entry.size
        removed++
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") bytes -= entry.size
      }
    }
    return { removed, bytes }
  }

  const settle = async (trace?: BuildTrace) => {
    const added = written
    written = 0
    const bytes = (await readUsage()) + added
    if (bytes <= limit) {
      if (added) await store(usage, encoder.encode(JSON.stringify({ bytes })))
      return
    }
    const args: TraceArgs = {}
    const run = async () => {
      const result = await evict()
      args.removed = result.removed
      args.bytes = result.bytes
      await store(usage, encoder.encode(JSON.stringify({ bytes: result.bytes })))
    }
    await (trace ? trace.step("memo-evict", run, args) : run())
  }

  return {
    async get(step, key) {
      const count = countOf(step.name)
      const file = pathOf(step.name, key)
      const found = await stat(file).catch(() => undefined)
      const bytes =
        found &&
        (await Bun.file(file)
          .bytes()
          .catch(() => undefined))
      if (!found || !bytes) {
        count.misses++
        return undefined
      }
      const entry = decodeEntry(bytes, step, key)
      if (typeof entry === "string") {
        await rm(file, { force: true }).catch(() => {})
        debug(`Memo: ${relative(from, file).split("\\").join("/")} ${entry}; computed again`)
        count.misses++
        return undefined
      }
      count.hits++
      used.add(file)
      const at = now()
      if (at - found.mtimeMs > TOUCH_AGE) await utimes(file, new Date(at), new Date(at)).catch(() => {})
      return entry
    },
    async set(step, key, entry) {
      const data = encodeEntry(step, key, entry)
      if (await store(pathOf(step.name, key), data)) written += data.length
    },
    counts(step) {
      return { ...countOf(step) }
    },
    async finish(trace) {
      try {
        await settle(trace)
      } finally {
        started = now()
        used.clear()
        counts.clear()
      }
    },
  }
}

const memos = new WeakMap<HamurContext, ContentMemo>()

/** The content memo of this context; each build starts at its first call or at the previous build's `finish`. */
export function contentMemo(hamur: HamurContext): ContentMemo {
  let memo = memos.get(hamur)
  if (!memo) {
    const { cacheDir } = hamur.options
    const log = buildLogger("hamur")
    memo = createContentMemo({
      dir: memoDir(cacheDir),
      from: cacheDir,
      debug: (message) => log.debug(message),
      warn: (message) => log.warn(message),
    })
    memos.set(hamur, memo)
  }
  return memo
}
