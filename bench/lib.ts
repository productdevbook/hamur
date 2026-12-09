import { existsSync, readFileSync, realpathSync, rmSync } from "node:fs"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve } from "node:path"
import { gzipSync } from "node:zlib"

export const OHA_IMAGE = "ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f"
export const CONNECTIONS = 50

const BENCH = import.meta.dir

export interface Server {
  origin: string
  pid: number
  startMs: number
  stop(): Promise<void>
}

const running = new Set<() => Promise<void>>()

export async function stopAll(): Promise<void> {
  await Promise.all([...running].map((stop) => stop()))
}

export async function startProcess(
  dir: string,
  command: string[],
  port: number,
  probe: (origin: string) => Promise<boolean>,
  timeoutMs = 30_000,
): Promise<Server> {
  const t0 = performance.now()
  const child = Bun.spawn(command, {
    cwd: dir,
    env: {
      ...process.env,
      PORT: String(port),
      NITRO_PORT: String(port),
      HOST: "127.0.0.1",
      NITRO_HOST: "127.0.0.1",
      HOSTNAME: "127.0.0.1",
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      ASTRO_TELEMETRY_DISABLED: "1",
    },
    stdout: "ignore",
    stderr: "ignore",
  })
  const origin = `http://127.0.0.1:${port}`
  const stop = async () => {
    running.delete(stop)
    child.kill()
    await child.exited
  }
  running.add(stop)
  for (;;) {
    if (child.exitCode !== null) throw new Error(`${command.join(" ")} exited with ${child.exitCode}`)
    if (performance.now() - t0 > timeoutMs) {
      await stop()
      throw new Error(`no 200 from ${origin}/ within ${timeoutMs / 1000} s`)
    }
    if (await probe(origin)) return { origin, pid: child.pid, startMs: performance.now() - t0, stop }
    await Bun.sleep(2)
  }
}

export function clientJs(html: string): string[] {
  const urls = new Set<string>()
  for (const tag of html.match(/<astro-island\b[^>]*>/g) ?? []) {
    for (const attr of ["component-url", "renderer-url"]) {
      const url = new RegExp(`\\b${attr}=["']([^"']+)["']`).exec(tag)?.[1]
      if (url) urls.add(url)
    }
  }
  for (const tag of html.match(/<(?:script|link)\b[^>]*>/g) ?? []) {
    if (tag.startsWith("<script")) {
      if (/\bnomodule\b/i.test(tag)) continue
      const type = /\btype=["']?([^"'\s>]+)/.exec(tag)?.[1]
      if (type === "importmap" || type === "application/json") continue
      const src = /\bsrc=["']([^"']+)["']/.exec(tag)?.[1]
      if (src) urls.add(src)
    } else if (
      /\brel=["']?modulepreload/.test(tag) ||
      (/\brel=["']?preload/.test(tag) && /\bas=["']?script/.test(tag))
    ) {
      const href = /\bhref=["']([^"']+)["']/.exec(tag)?.[1]
      if (href) urls.add(href)
    }
  }
  return [...urls]
}

export interface OhaResult {
  rps: number
  p50Ms: number
  p99Ms: number
  ok: number
  total: number
}

export function parseOha(stdout: string): OhaResult {
  const json = JSON.parse(stdout) as {
    summary: { requestsPerSec: number }
    latencyPercentiles: { p50: number; p99: number }
    statusCodeDistribution: Record<string, number>
  }
  const total = Object.values(json.statusCodeDistribution).reduce((a, b) => a + b, 0)
  return {
    rps: json.summary.requestsPerSec,
    p50Ms: json.latencyPercentiles.p50 * 1000,
    p99Ms: json.latencyPercentiles.p99 * 1000,
    ok: json.statusCodeDistribution["200"] ?? 0,
    total,
  }
}

export function oha(url: string, seconds: number, extra: string[] = []): OhaResult {
  const args = ["-z", `${seconds}s`, "-c", String(CONNECTIONS), "--no-tui", "--output-format", "json", ...extra, url]
  const cmd = process.env.BENCH_OHA
    ? [process.env.BENCH_OHA, ...args]
    : ["docker", "run", "--rm", "--network", "host", OHA_IMAGE, ...args]
  const r = Bun.spawnSync(cmd, { cwd: BENCH, env: process.env, stdout: "pipe", stderr: "pipe" })
  if (r.exitCode !== 0)
    throw new Error(`${cmd.join(" ")} (cwd ${BENCH}) exited ${r.exitCode}\n${r.stdout}\n${r.stderr}`)
  return parseOha(r.stdout.toString())
}

export interface TimedRun {
  seconds: number
  userSeconds: number | null
  systemSeconds: number | null
  rssMb: number | null
  stdout: string
  stderr: string
}

/** Runs `cmd` under `/usr/bin/time` where it exists: wall seconds are the harness's own clock, user and system seconds and peak RSS come from `time`. */
export function timedRun(cmd: string[], cwd: string, env: Record<string, string> = {}): TimedRun {
  const hasTime = process.platform === "linux" && existsSync("/usr/bin/time")
  const record = join(tmpdir(), `bench-time-${process.pid}-${Math.random().toString(36).slice(2)}`)
  const t0 = performance.now()
  const r = Bun.spawnSync(hasTime ? ["/usr/bin/time", "-o", record, "-f", "%e %U %S %M", ...cmd] : cmd, {
    cwd,
    env: { ...process.env, NODE_ENV: "production", ...env },
    stdout: "pipe",
    stderr: "pipe",
  })
  const seconds = (performance.now() - t0) / 1000
  const timed = hasTime ? readFileSync(record, "utf8").trim().split("\n").pop()! : ""
  if (hasTime) rmSync(record, { force: true })
  if (r.exitCode !== 0) throw new Error(`${cmd.join(" ")} (cwd ${cwd}) exited ${r.exitCode}\n${r.stdout}\n${r.stderr}`)
  const [, user, system, rss] = timed.match(/^[\d.]+ ([\d.]+) ([\d.]+) (\d+)$/) ?? []
  return {
    seconds,
    userSeconds: user === undefined ? null : Number(user),
    systemSeconds: system === undefined ? null : Number(system),
    rssMb: rss === undefined ? null : Number(rss) / 1024,
    stdout: r.stdout.toString(),
    stderr: r.stderr.toString(),
  }
}

export const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

export function componentSource(i: number, n: number): string {
  const children = [2 * i + 1, 2 * i + 2].filter((c) => c < n)
  const imports = children.map((c) => `import { C${c} } from "./C${c}";`).join("\n")
  const state = i % 10 === 0
  return `${state ? 'import { useState } from "react";\n' : ""}${imports}

export function C${i}() {
${state ? `  const [count, setCount] = useState(${i});\n` : ""}  return (
    <div className="c${i % 50}" data-i="${i}">
      <span>Component ${i}</span>
${state ? `      <button type="button" onClick={() => setCount(count + 1)}>{count}</button>\n` : ""}${children.map((c) => `      <C${c} />`).join("\n")}
    </div>
  );
}
`
}

export async function generateTree(dir: string, n: number): Promise<void> {
  await mkdir(dir, { recursive: true })
  await Promise.all(Array.from({ length: n }, (_, i) => writeFile(join(dir, `C${i}.tsx`), componentSource(i, n))))
}

export const pageSource = (n: number) =>
  `import { C0 } from "../tree/C0";\nexport default function Home() {\n  return <main><h1>Scale ${n}</h1><C0 /></main>;\n}\n`

export const floorAppSource = (n: number) =>
  `import { C0 } from "./tree/C0";\nexport function App() {\n  return <main><h1>Scale ${n}</h1><C0 /></main>;\n}\n`

export const BUDGET_SECONDS = 1.0

export function verdict(n: number, overSeconds: number, budget = BUDGET_SECONDS): string {
  const line = `over the floor at ${n.toLocaleString("en-US")}: ${overSeconds.toFixed(2)} s (budget ${budget.toFixed(1)} s)`
  return overSeconds > budget ? `${line} over budget` : line
}

const BASE64 = new Map(
  [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"].map((char, index) => [char, index]),
)

function vlq(part: string): number[] {
  const values: number[] = []
  let value = 0
  let shift = 0
  for (const char of part) {
    const digit = BASE64.get(char)
    if (digit === undefined) throw new SyntaxError(`Invalid source map mapping "${part}"`)
    value += (digit & 31) << shift
    if (digit & 32) shift += 5
    else {
      values.push(value & 1 ? -(value >>> 1) : value >>> 1)
      value = 0
      shift = 0
    }
  }
  return values
}

export const GLUE = "glue"

/** Gives each byte of `code` to the key of the source whose mapping segment covers it, from a segment's column to the next segment's; bytes no segment covers go to `glue`. */
export function attribute(
  code: string,
  map: { sources: string[]; mappings: string },
  keyOf: (source: string) => string,
): Map<string, Buffer[]> {
  const rows = new Map<string, Buffer[]>()
  const add = (key: string, bytes: Buffer) => {
    if (bytes.length === 0) return
    const list = rows.get(key)
    if (list) list.push(bytes)
    else rows.set(key, [bytes])
  }
  const keys = map.sources.map(keyOf)
  const mapped = map.mappings.split(";")
  const lines = code.split("\n")
  let source = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const bytes = Buffer.from(line)
    const ascii = bytes.length === line.length
    const at = (column: number) => Math.min(bytes.length, ascii ? column : Buffer.byteLength(line.slice(0, column)))
    const segments: { column: number; key: string }[] = []
    let column = 0
    for (const part of (mapped[i] ?? "").split(",")) {
      if (!part) continue
      const values = vlq(part)
      column += values[0]!
      if (values.length < 4) {
        segments.push({ column, key: GLUE })
        continue
      }
      source += values[1]!
      segments.push({ column, key: keys[source] ?? GLUE })
    }
    let from = 0
    let key = GLUE
    for (const segment of segments) {
      const to = at(segment.column)
      add(key, bytes.subarray(from, to))
      from = Math.max(from, to)
      key = segment.key
    }
    add(key, bytes.subarray(from))
    if (i < lines.length - 1) add(GLUE, Buffer.from("\n"))
  }
  return rows
}

/** The row a source belongs to: `package:<name>`, `runtime:<module>`, `adapter:<module>`, `app` or `other`; `path` is absolute (or carries `hamur-virtual:`) and `root` is the app's directory. */
export function sourceKey(path: string, root: string): string {
  const virtual = /hamur-virtual:(#hamur\/[^\s]+)/.exec(path)
  if (virtual) return `runtime:${virtual[1]}`
  const normal = path.replaceAll("\\", "/")
  const modules = normal.lastIndexOf("node_modules/")
  if (modules !== -1) {
    const rest = normal.slice(modules + "node_modules/".length)
    const parts = rest.split("/")
    const name = rest.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
    const inside = parts.slice(name.split("/").length).join("/")
    if (name === "hamur") return `runtime:${inside}`
    if (name.startsWith("@hamur/adapter-")) return `adapter:${inside}`
    if (!name.startsWith("@hamur/")) return `package:${name}`
  }
  const core = /(?:^|\/)packages\/hamur\/(src\/.*)$/.exec(normal)
  if (core) return `runtime:${core[1]}`
  const adapter = /(?:^|\/)packages\/adapter-[^/]+\/(.*)$/.exec(normal)
  if (adapter) return `adapter:${adapter[1]}`
  const roots = [root, ...(existsSync(root) ? [realpathSync(root)] : [])]
  if (roots.some((dir) => normal.startsWith(`${dir.replaceAll("\\", "/")}/`))) return "app"
  return "other"
}

export interface ClientBytesPart {
  files: number
  raw: number
  gzip: number
  rows: Map<string, Buffer>
}

/** `entry` is the part of the files in the entry closure (`entryClosure`); all of them when the build gave no closure. */
export interface ClientBytes extends ClientBytesPart {
  entry: ClientBytesPart
}

export const ENTRY_CLOSURE_FILE = "entry-closure.json"

interface ClosureRoute {
  name: string
  path: string
  children: ClosureRoute[]
}

/** The name of the page at `/`, the first in route order. */
export function homeRoute(routes: readonly ClosureRoute[]): string {
  for (const route of routes) {
    if (route.path === "/") return route.name
    const inner = route.children.length ? homeRoute(route.children) : ""
    if (inner) return inner
  }
  return ""
}

/** The JS output names (no `./`) reached through `import-statement` edges from the output of `entryInput` and from each of `also`. */
export function entryClosure(
  outputs: Record<string, { entryPoint?: string; imports: { path: string; kind: string }[] }>,
  entryInput: string,
  also: readonly string[],
): Set<string> {
  const name = (path: string) => path.replace(/^\.\//, "")
  const byName = new Map(Object.entries(outputs).map(([path, output]) => [name(path), output]))
  const entry = Object.keys(outputs).find((path) => outputs[path]!.entryPoint === entryInput)
  if (entry === undefined) throw new Error(`no output has the entry point ${entryInput}`)
  const seen = new Set<string>()
  const queue = [name(entry), ...also.map(name)]
  while (queue.length) {
    const path = queue.pop()!
    if (seen.has(path)) continue
    const output = byName.get(path)
    if (!output) throw new Error(`${path} is not an output of the build`)
    seen.add(path)
    for (const dependency of output.imports)
      if (dependency.kind === "import-statement" && dependency.path.endsWith(".js")) queue.push(name(dependency.path))
  }
  return seen
}

export const rowSize = (bytes: Buffer) => ({ raw: bytes.length, gzip: bytes.length === 0 ? 0 : gzipSync(bytes).length })

async function jsFiles(dir: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith(".js")) found.push(join(entry.parentPath, entry.name))
  }
  return found.sort()
}

const trimmed = (text: string) =>
  text.replace(/(?:\n*\/\/# (?:debugId|sourceMappingURL)=[^\n]*)+\n*$/, "").replace(/\n+$/, "")

/** `written` holds the client as the build writes it; `mapped` holds the same build with an external source map. Each written file is read through the map of the file with the same code. `closure` names the files of `mapped`, relative to it, in the entry closure. */
export async function clientBytes(
  written: string,
  mapped: string,
  root: string,
  closure?: ReadonlySet<string>,
): Promise<ClientBytes> {
  const byCode = new Map<string, string>()
  for (const file of await jsFiles(mapped)) byCode.set(trimmed(await readFile(file, "utf8")), file)
  const files = await jsFiles(written)
  const total = createPart()
  const entry = createPart()
  for (const file of files) {
    const text = await readFile(file, "utf8")
    const twin = byCode.get(trimmed(text))
    if (!twin) throw new Error(`${file} has no file with the same code among the files of ${mapped}`)
    // The chunk graph file is data the build writes itself, with no source map.
    const map = (
      (await Bun.file(`${twin}.map`).exists())
        ? JSON.parse(await readFile(`${twin}.map`, "utf8"))
        : { sources: [], mappings: "" }
    ) as { sources: string[]; mappings: string }
    const base = dirname(twin)
    const rows = attribute(text, map, (source) =>
      sourceKey(source.includes("hamur-virtual:") ? source : resolve(base, source), root),
    )
    total.add(text, rows)
    if (!closure || closure.has(relative(mapped, twin).split("\\").join("/"))) entry.add(text, rows)
  }
  return { ...total.done(written), entry: entry.done(`the entry closure of ${written}`) }
}

function createPart() {
  const parts = new Map<string, Buffer[]>()
  let files = 0
  let raw = 0
  let gzip = 0
  return {
    add(text: string, rows: Map<string, Buffer[]>) {
      for (const [key, list] of rows) {
        const all = parts.get(key)
        if (all) all.push(...list)
        else parts.set(key, [...list])
      }
      files++
      raw += Buffer.byteLength(text)
      gzip += gzipSync(Buffer.from(text)).length
    },
    done(label: string): ClientBytesPart {
      const rows = new Map([...parts].map(([key, list]) => [key, Buffer.concat(list)]))
      const sum = [...rows.values()].reduce((all, bytes) => all + bytes.length, 0)
      if (sum !== raw) throw new Error(`the rows of ${label} sum to ${sum} bytes, the files hold ${raw}`)
      return { files, raw, gzip, rows }
    },
  }
}
