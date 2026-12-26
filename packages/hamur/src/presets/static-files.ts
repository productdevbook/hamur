import { readFileSync, statSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { isPrerenderServer } from "../shared/prerender.ts"
import { embeddedFile, type StaticFile } from "../shared/static.ts"
import type { PublicAssets } from "./public-assets.ts"

type Table = PublicAssets["files"]
const codings: Record<string, string> = { ".br": "br", ".zst": "zstd", ".gz": "gzip" }

function listed(table: Table, path: string) {
  if (Object.hasOwn(table, path)) return !!table[path]
  const dot = path.lastIndexOf(".")
  const suffix = dot === -1 ? "" : path.slice(dot)
  const base = path.slice(0, dot)
  return (
    Object.hasOwn(codings, suffix) && Object.hasOwn(table, base) && table[base]?.encodings?.includes(codings[suffix]!)
  )
}

function known(table: Table | undefined, path: string, size: number) {
  const entry = table && Object.hasOwn(table, path) ? table[path] : undefined
  return entry && entry.size === size ? { etag: entry.etag, encodings: entry.encodings ?? [] } : {}
}

function assets(url: string): Table | undefined {
  try {
    return JSON.parse(readFileSync(new URL("./public-assets.json", url), "utf8")).files ?? {}
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
}

export function diskFiles(
  url: string,
  assetsPath: string,
  open: (file: string, size: number, range?: Parameters<StaticFile["open"]>[0]) => BodyInit,
) {
  const dir = fileURLToPath(new URL("../public/", url))
  const table = assets(url)
  const prerender = isPrerenderServer()
  return {
    assetsPath,
    table,
    async read(path: string): Promise<StaticFile | undefined> {
      if (table === undefined ? !prerender : !listed(table, path)) return undefined
      try {
        const file = dir + path
        const info = statSync(file, { throwIfNoEntry: false })
        if (!info?.isFile()) return undefined
        return {
          size: info.size,
          mtimeMs: info.mtimeMs,
          ...known(table, path, info.size),
          open: (range) => open(file, info.size, range),
        }
      } catch {
        return undefined
      }
    },
  }
}

interface Embedded {
  table: Table
  files: Record<string, [string, number, number]>
}

export function embeddedFiles({ table, files }: Embedded, assetsPath: string) {
  const opened = new Map<string, StaticFile>()
  return {
    assetsPath,
    table,
    async read(path: string) {
      if (!listed(table, path) || !Object.hasOwn(files, path)) return undefined
      let file = opened.get(path)
      if (!file) {
        const [source, size, mtimeMs] = files[path]!
        file = embeddedFile(path, { size, mtimeMs, ...known(table, path, size) }, () => Bun.file(source))
        opened.set(path, file)
      }
      return file
    },
  }
}
