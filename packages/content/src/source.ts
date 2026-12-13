import { diagnostic } from "hamur/kit"
import { existsSync } from "node:fs"
import { join, resolve, sep } from "node:path"
import type { Logger } from "hamur/server"
import { ContentError } from "./error.ts"
import { fetchRepository } from "./loaders/git.ts"
import type { CollectionSource, RemoteSourceOptions, SourceOptions } from "./types.ts"

export interface SourceFile {
  /** The absolute directory `relative` is below. */
  cwd: string
  /** Absolute path. */
  file: string
  /** The path below the source's `cwd`, with `/`. */
  relative: string
  stem: string
  extension: string
  /** The page path from the source's `prefix` and `relative`. */
  path: string
}

const PREFIX = /^(\d+)\./

export function pagePath(prefix: string, relative: string): string {
  const segments = relative.split("/")
  segments[segments.length - 1] = segments.at(-1)!.replace(/\.[^.]*$/, "")
  const parts = segments.map((segment) => segment.replace(PREFIX, ""))
  if (parts.at(-1) === "index") parts.pop()
  const base = prefix.replace(/\/+$/, "")
  return parts.length ? `${base}/${parts.join("/")}` : base || "/"
}

function compareSegment(a: string, b: string): number {
  const left = PREFIX.exec(a)
  const right = PREFIX.exec(b)
  if (left && !right) return -1
  if (!left && right) return 1
  if (left && right && Number(left[1]) !== Number(right[1])) return Number(left[1]) - Number(right[1])
  return a < b ? -1 : a > b ? 1 : 0
}

/** Source order: segment by segment, a number prefix numerically and before none, then by name. */
export function compareSource(a: string, b: string): number {
  const left = a.split("/")
  const right = b.split("/")
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const order = compareSegment(left[index]!, right[index]!)
    if (order !== 0) return order
  }
  return left.length - right.length
}

const options = (source: string | SourceOptions | RemoteSourceOptions): SourceOptions | RemoteSourceOptions =>
  typeof source === "string" ? { include: source } : source

export interface RemoteContext {
  /** `<cacheDir>`; default `<rootDir>/node_modules/.cache/hamur`. */
  cacheDir?: string
  logger?: Logger
}

/** The files of one collection: each source's files in source order, the sources in the order given; a remote source's files are below its cached copy. */
export async function setupSources(
  rootDir: string,
  source: CollectionSource,
  remote: RemoteContext = {},
): Promise<SourceFile[]> {
  const files: SourceFile[] = []
  const seen = new Set<string>()
  for (const entry of (Array.isArray(source) ? source : [source]).map(options)) {
    const cwd =
      entry.repository !== undefined
        ? await fetchRepository(entry, {
            cacheDir: remote.cacheDir ?? join(rootDir, "node_modules/.cache/hamur"),
            ...(remote.logger ? { logger: remote.logger } : {}),
          })
        : resolve(rootDir, "content", entry.cwd ?? "")
    if (!existsSync(cwd)) {
      if (entry.repository !== undefined)
        throw new ContentError("HAMUR_E5368", diagnostic("HAMUR_E5368", { repository: entry.repository, cwd }))
      continue
    }
    const exclude = (entry.exclude ?? []).map((pattern) => new Bun.Glob(pattern))
    const found: string[] = []
    for await (const match of new Bun.Glob(entry.include).scan({ cwd, onlyFiles: true })) {
      const relative = match.split(sep).join("/")
      if (!exclude.some((glob) => glob.match(relative))) found.push(relative)
    }
    for (const relative of found.sort(compareSource)) {
      const file = resolve(cwd, relative)
      if (seen.has(file)) continue
      seen.add(file)
      const dot = relative.lastIndexOf(".")
      const extension = dot > relative.lastIndexOf("/") ? relative.slice(dot + 1) : ""
      const stem = extension ? relative.slice(0, dot) : relative
      files.push({ cwd, file, relative, stem, extension, path: pagePath(entry.prefix ?? "/", relative) })
    }
  }
  return files
}
