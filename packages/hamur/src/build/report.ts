import { readdir } from "node:fs/promises"
import { isAbsolute, join, relative, resolve } from "node:path"
import { fromRealPath } from "./paths.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { sizeMeter, statFiles } from "./gzip-sizes.ts"
import type { HamurContext } from "./context.ts"
import type { TraceArgs } from "./trace.ts"

export interface OutputFile {
  file: string
  size: number
  /** Only for the files a browser downloads gzipped; see `isGzipped`. */
  gzip?: number
}

/** The build's own description, written last; it is not one of the files it describes. */
const REPORT_FILE = "report.json"

const PRECOMPRESSED = /\.(?:map|gz|br|zst)$/

/** A gzip size means something for a file under `public/` that is not a source map or a precompressed variant. */
export const isGzipped = (file: string): boolean => file.startsWith("public/") && !PRECOMPRESSED.test(file)

export async function listOutput(hamur: HamurContext, args: TraceArgs = {}): Promise<OutputFile[]> {
  const outputDir = hamur.options.outputDir
  const entries = await readdir(outputDir, { recursive: true, withFileTypes: true })
  const found = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
  const listed = found.map((path) => relative(outputDir, path).split("\\").join("/"))
  const paths = found.filter((_, i) => listed[i] !== REPORT_FILE)
  const names = listed.filter((name) => name !== REPORT_FILE)
  const stats = await statFiles(paths)
  const chosen = names.flatMap((name, i) => (isGzipped(name) ? i : []))
  const meter = sizeMeter(hamur)
  const before = meter.gzipped
  const gzip = await meter.gzip(
    chosen.map((i) => paths[i]!),
    chosen.map((i) => stats[i]!),
  )
  args.files = paths.length
  args.gzipped = meter.gzipped - before
  await meter.save()
  const files: OutputFile[] = names.map((file, i) => ({ file, size: stats[i]!.size }))
  chosen.forEach((i, at) => (files[i]!.gzip = gzip[at]!))
  return files.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0))
}

export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(2)} kB`
  return `${(bytes / 1_000_000).toFixed(2)} MB`
}

export interface TableOptions {
  /** `public/`-relative assets directory with a trailing slash, such as `_hamur/` (empty when assets sit in `public/`). */
  assetsPath?: string
  /** Every file gets its own row, whatever the count. */
  all?: boolean
}

/** Above this many files the table sums the files of `public/` per directory. */
export const TABLE_FILE_LIMIT = 50

interface Row {
  key: string
  label: string
  size: number
  gzip: number | undefined
}

/** The directory row a file under `public/` is summed into, or `undefined` when the file keeps its own row. */
function groupOf(file: string, assetsPath: string): string | undefined {
  if (!file.startsWith("public/")) return undefined
  const assets = `public/${assetsPath}`
  const base = file.startsWith(assets) ? assets : "public/"
  const rest = file.slice(base.length)
  const slash = rest.indexOf("/")
  return slash < 0 ? undefined : `${base}${rest.slice(0, slash + 1)}`
}

function rowsOf(files: OutputFile[], options: TableOptions): Row[] {
  if (options.all || files.length <= TABLE_FILE_LIMIT)
    return files.map((f) => ({ key: f.file, label: f.file, size: f.size, gzip: f.gzip }))
  const rows: Row[] = []
  const groups = new Map<string, Row & { count: number }>()
  for (const f of files) {
    const group = groupOf(f.file, options.assetsPath ?? "")
    if (group === undefined) {
      rows.push({ key: f.file, label: f.file, size: f.size, gzip: f.gzip })
      continue
    }
    const row = groups.get(group) ?? { key: group, label: group, size: 0, gzip: undefined, count: 0 }
    row.size += f.size
    if (f.gzip !== undefined) row.gzip = (row.gzip ?? 0) + f.gzip
    row.count++
    groups.set(group, row)
  }
  for (const row of groups.values())
    rows.push({ ...row, label: `${row.label} (${row.count} ${row.count === 1 ? "file" : "files"})` })
  return rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

export function formatTable(files: OutputFile[], options: TableOptions = {}): string[] {
  const rows = [
    ["File", "Size", "Gzip"],
    ...rowsOf(files, options).map((r) => [
      r.label,
      formatSize(r.size),
      r.gzip === undefined ? "-" : formatSize(r.gzip),
    ]),
  ]
  const width = [0, 1, 2].map((column) => Math.max(...rows.map((row) => row[column]!.length)))
  return rows.map(
    (row) => `${row[0]!.padEnd(width[0]!)}  ${row[1]!.padStart(width[1]!)}  ${row[2]!.padStart(width[2]!)}`,
  )
}

/** A metafile input as the reports name it: relative to `rootDir`, a virtual module or a `node:`-style name as is. */
export function moduleLabel(rootDir: string): (input: string) => string {
  const appPath = fromRealPath([rootDir])
  return (input) => {
    if (/^[\w-]+:/.test(input) && !isAbsolute(input)) return input
    return relative(rootDir, appPath(resolve(process.cwd(), input)))
      .split("\\")
      .join("/")
  }
}

/** `--analyze`: per client JS chunk, its size and its `limit` largest modules by bytes in that chunk (from the metafile). */
export function analyzeChunks(metafile: Bun.BuildMetafile, rootDir: string, limit = 20): string[] {
  const label = moduleLabel(rootDir)
  const lines: string[] = []
  const chunks = Object.entries(metafile.outputs)
    .filter(([path]) => /\.m?js$/.test(path))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [path, output] of chunks) {
    const modules = Object.entries(output.inputs)
      .map(([input, { bytesInOutput }]) => ({ input: label(input), bytes: bytesInOutput }))
      .filter((module) => module.bytes > 0)
      .sort((a, b) => b.bytes - a.bytes || (a.input < b.input ? -1 : 1))
    if (lines.length) lines.push("")
    const shown = modules.slice(0, limit)
    lines.push(
      `${path.replace(/^\.\//, "")}  ${formatSize(output.bytes)}  (${modules.length} modules${modules.length > limit ? `, largest ${limit}` : ""})`,
    )
    const width = Math.max(0, ...shown.map((module) => formatSize(module.bytes).length))
    for (const module of shown) lines.push(`  ${formatSize(module.bytes).padStart(width)}  ${module.input}`)
  }
  return lines
}

const KIB = 1024

export function packageOf(input: string): string | undefined {
  const at = input.lastIndexOf("node_modules/")
  if (at < 0) return undefined
  const [first, second] = input.slice(at + "node_modules/".length).split("/")
  return first?.startsWith("@") ? `${first}/${second}` : first
}

/** The warning for client JS chunks above `limit` KiB, each with its two largest packages from the metafile; `undefined` when none is over or `limit` is `0`. */
export function chunkSizeWarning(metafile: Bun.BuildMetafile, limit: number): string | undefined {
  if (limit === 0) return undefined
  const large = Object.entries(metafile.outputs)
    .filter(([path, output]) => /\.m?js$/.test(path) && output.bytes > limit * KIB)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  if (!large.length) return undefined
  const parts = large.map(([path, output]) => {
    const sizes = new Map<string, number>()
    for (const [input, { bytesInOutput }] of Object.entries(output.inputs)) {
      const name = packageOf(input)
      if (name !== undefined && bytesInOutput > 0) sizes.set(name, (sizes.get(name) ?? 0) + bytesInOutput)
    }
    const top = [...sizes]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 2)
      .map(([name]) => name)
    return `${path.replace(/^\.\//, "")} (${[`${Math.round(output.bytes / KIB)} KiB`, ...top].join(", ")})`
  })
  const noun = large.length === 1 ? "client chunk is" : "client chunks are"
  return `[hamur] ${diagnostic("HAMUR_W1202", `${large.length} ${noun} larger than ${limit} KiB after minification: ${parts.join(", ")}; split them with import() or raise build.chunkSizeWarningLimit`)}`
}
