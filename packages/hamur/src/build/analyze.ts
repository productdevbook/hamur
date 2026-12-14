import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { mkdir } from "node:fs/promises"
import { basename, isAbsolute, join, resolve } from "node:path"
import { formatSize, moduleLabel, packageOf } from "./report.ts"
import { squarify, type Rect } from "./treemap.ts"

export interface AnalyzeModule {
  path: string
  bytes: number
}

export interface AnalyzePackage {
  name: string
  bytes: number
  modules: AnalyzeModule[]
}

export interface AnalyzeChunk {
  file: string
  bytes: number
  gzip: number
  /** The chunk's import map key; absent for a chunk the import map does not name. */
  key?: string
  packages: AnalyzePackage[]
}

export interface AnalyzeTarget {
  bytes: number
  gzip: number
  chunks: AnalyzeChunk[]
}

export interface AnalyzeStats {
  client: AnalyzeTarget
  server?: AnalyzeTarget
}

export interface RouteInsight {
  route: string
  loads: number
  chunks: Array<{ file: string; loads: number }>
}

export interface TargetInput {
  metafile: Bun.BuildMetafile
  /** The directory the metafile's output paths are relative to. */
  outdir: string
  rootDir: string
  /** Every chunk specifier of the client build and the URL of its file, `hamur.chunkURLs`. */
  importMap?: Record<string, string>
}

const OTHER = "(other)"
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function packagesOf(
  inputs: Bun.BuildMetafile["outputs"][string]["inputs"],
  bytes: number,
  label: (input: string) => string,
): AnalyzePackage[] {
  const groups = new Map<string, AnalyzeModule[]>()
  for (const [input, { bytesInOutput }] of Object.entries(inputs)) {
    if (bytesInOutput <= 0) continue
    const name = packageOf(input) ?? (/^[\w-]+:/.test(input) && !isAbsolute(input) ? "(virtual)" : "(app)")
    const modules = groups.get(name) ?? []
    modules.push({ path: label(input), bytes: bytesInOutput })
    groups.set(name, modules)
  }
  const modules = [...groups.values()].flat()
  const sum = modules.reduce((total, module) => total + module.bytes, 0)
  if (sum > bytes && sum > 0) {
    // the chunk text was rewritten after the build, so its modules can add up to a few bytes more than the file
    const scale = bytes / sum
    let rest = bytes
    for (const module of modules) rest -= module.bytes = Math.floor(module.bytes * scale)
    const largest = modules.reduce((a, b) => (b.bytes > a.bytes ? b : a), modules[0]!)
    largest.bytes += rest
  }
  const packages: AnalyzePackage[] = [...groups].map(([name, list]) => ({
    name,
    bytes: list.reduce((total, module) => total + module.bytes, 0),
    modules: list.sort((a, b) => b.bytes - a.bytes || compare(a.path, b.path)),
  }))
  const remainder = bytes - packages.reduce((total, pkg) => total + pkg.bytes, 0)
  if (remainder > 0) packages.push({ name: OTHER, bytes: remainder, modules: [{ path: OTHER, bytes: remainder }] })
  return packages.sort((a, b) => b.bytes - a.bytes || compare(a.name, b.name))
}

export async function analyzeTarget({
  metafile,
  outdir,
  rootDir,
  importMap = {},
}: TargetInput): Promise<AnalyzeTarget> {
  const label = moduleLabel(rootDir)
  const keys = new Map(Object.entries(importMap).map(([key, url]) => [url.split("/").pop()!, key]))
  const chunks: AnalyzeChunk[] = []
  for (const [path, output] of Object.entries(metafile.outputs)) {
    if (!/\.m?js$/.test(path)) continue
    const file = path.replace(/^\.\//, "")
    const inOutdir = Bun.file(join(outdir, file))
    const disk = (await inOutdir.exists()) ? inOutdir : Bun.file(resolve(path))
    const gzip = (await disk.exists()) ? Bun.gzipSync(await disk.bytes()).length : 0
    const key = keys.get(basename(file))
    chunks.push({
      file,
      bytes: output.bytes,
      gzip,
      ...(key === undefined ? {} : { key }),
      packages: packagesOf(output.inputs, output.bytes, label),
    })
  }
  chunks.sort((a, b) => compare(a.file, b.file))
  return {
    bytes: chunks.reduce((total, chunk) => total + chunk.bytes, 0),
    gzip: chunks.reduce((total, chunk) => total + chunk.gzip, 0),
    chunks,
  }
}

/** A file of client reports: the array of them, or the `{ reports }` body the endpoint takes; only `chunks` reports count. */
export function readInsights(text: string, file: string): RouteInsight[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new DiagnosticError("HAMUR_E1437", diagnostic("HAMUR_E1437", { file }))
  }
  const list = Array.isArray(parsed) ? parsed : (parsed as { reports?: unknown } | null)?.reports
  if (!Array.isArray(list)) throw new DiagnosticError("HAMUR_E1438", diagnostic("HAMUR_E1438", { file }))
  const routes = new Map<string, { loads: number; chunks: Map<string, number> }>()
  for (const report of list as Array<Record<string, unknown> | null>) {
    if (report?.type !== "chunks" || typeof report.route !== "string" || !Array.isArray(report.chunks)) continue
    const entry = routes.get(report.route) ?? { loads: 0, chunks: new Map() }
    entry.loads++
    for (const chunk of new Set(report.chunks.filter((name): name is string => typeof name === "string")))
      entry.chunks.set(chunk, (entry.chunks.get(chunk) ?? 0) + 1)
    routes.set(report.route, entry)
  }
  return [...routes]
    .map(([route, { loads, chunks }]) => ({
      route,
      loads,
      chunks: [...chunks]
        .map(([name, count]) => ({ file: name, loads: count }))
        .sort((a, b) => b.loads - a.loads || compare(a.file, b.file)),
    }))
    .sort((a, b) => b.loads - a.loads || compare(a.route, b.route))
}

const escapeHTML = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
const fixed = (n: number) => String(Math.round(n * 100) / 100)

const WIDTH = 1200
const HEIGHT = 640
const HEAD = 14
const CHAR = 6.4

function fit(text: string, width: number): string {
  const room = Math.floor((width - 6) / CHAR)
  if (room < 3) return ""
  return text.length <= room ? text : `${text.slice(0, room - 1)}…`
}

export function treemapSVG(target: AnalyzeTarget): string {
  const out: string[] = []
  const cell = (rect: Rect, hue: number, level: "c" | "p" | "m", name: string, title: string, head: boolean) => {
    out.push(
      `<g><title>${escapeHTML(title)}</title><rect x="${fixed(rect.x)}" y="${fixed(rect.y)}" width="${fixed(rect.w)}" height="${fixed(rect.h)}" style="fill:hsl(${hue} 45% var(--${level}))"/>`,
    )
    const shown = head ? fit(name, rect.w) : ""
    if (shown && rect.h >= HEAD)
      out.push(`<text x="${fixed(rect.x + 3)}" y="${fixed(rect.y + 10.5)}">${escapeHTML(shown)}</text>`)
    out.push("</g>")
  }
  const inside = (rect: Rect): Rect =>
    rect.w >= 40 && rect.h >= HEAD * 2
      ? { x: rect.x + 1, y: rect.y + HEAD, w: rect.w - 2, h: rect.h - HEAD - 1 }
      : { x: rect.x + 1, y: rect.y + 1, w: Math.max(0, rect.w - 2), h: Math.max(0, rect.h - 2) }
  const chunkRects = squarify(
    target.chunks.map((chunk) => chunk.bytes),
    { x: 0, y: 0, w: WIDTH, h: HEIGHT },
  )
  target.chunks.forEach((chunk, i) => {
    const hue = (i * 47) % 360
    const rect = chunkRects[i]!
    if (rect.w * rect.h === 0) return
    cell(
      rect,
      hue,
      "c",
      chunk.file,
      `${chunk.file}\n${formatSize(chunk.bytes)} raw, ${formatSize(chunk.gzip)} gzip${chunk.key ? `\nimport map key ${chunk.key}` : ""}`,
      true,
    )
    const packageRects = squarify(
      chunk.packages.map((pkg) => pkg.bytes),
      inside(rect),
    )
    chunk.packages.forEach((pkg, j) => {
      const packageRect = packageRects[j]!
      if (packageRect.w * packageRect.h === 0) return
      const gzip = chunk.bytes ? Math.round((chunk.gzip * pkg.bytes) / chunk.bytes) : 0
      cell(
        packageRect,
        hue,
        "p",
        pkg.name,
        `${pkg.name}\n${formatSize(pkg.bytes)} raw, about ${formatSize(gzip)} gzip`,
        true,
      )
      const moduleRects = squarify(
        pkg.modules.map((module) => module.bytes),
        inside(packageRect),
      )
      pkg.modules.forEach((module, k) => {
        const moduleRect = moduleRects[k]!
        if (moduleRect.w * moduleRect.h === 0) return
        cell(
          moduleRect,
          hue,
          "m",
          module.path.split("/").pop()!,
          `${module.path}\n${formatSize(module.bytes)} raw`,
          true,
        )
      })
    })
  })
  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" width="100%" role="img" aria-label="Treemap of chunks, packages and modules by raw size">${out.join("")}</svg>`
}

const STYLE = `:root{--panel:#fffefc;--fg:#222120;--fg-3:#7e7c79;--line:#e8e6e5;--c:84%;--p:74%;--m:64%}
@media (prefers-color-scheme:dark){:root{--panel:#191817;--fg:#f8f6f4;--fg-3:#74726e;--line:#272725;--c:26%;--p:34%;--m:42%}}
body{margin:0;padding:16px;background:var(--panel);color:var(--fg);font:14px/1.5 Inter,system-ui,sans-serif}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:24px 0 8px}p{margin:0 0 12px;color:var(--fg-3)}
svg{display:block;max-width:100%;height:auto;border:1px solid var(--line)}svg rect{stroke:var(--panel);stroke-width:1}svg text{font:11px monospace;fill:var(--fg);pointer-events:none}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:4px 8px;border-bottom:1px solid var(--line);vertical-align:top}td.n,th.n{text-align:right;white-space:nowrap}code{font-family:monospace;word-break:break-all}
details{margin:4px 0}summary{cursor:pointer}`

function chunkTable(target: AnalyzeTarget): string {
  const rows = target.chunks.map((chunk) => {
    const packages = chunk.packages
      .map(
        (pkg) =>
          `<details><summary>${escapeHTML(pkg.name)} <span>${formatSize(pkg.bytes)}</span></summary><table>${pkg.modules.map((module) => `<tr><td><code>${escapeHTML(module.path)}</code></td><td class="n">${formatSize(module.bytes)}</td></tr>`).join("")}</table></details>`,
      )
      .join("")
    return `<tr><td><code>${escapeHTML(chunk.file)}</code>${packages}</td><td>${chunk.key === undefined ? "" : `<code>${escapeHTML(chunk.key)}</code>`}</td><td class="n">${formatSize(chunk.bytes)}</td><td class="n">${formatSize(chunk.gzip)}</td></tr>`
  })
  return `<table><thead><tr><th>Chunk</th><th>Import map key</th><th class="n">Raw</th><th class="n">Gzip</th></tr></thead><tbody>${rows.join("")}</tbody></table>`
}

function insightsHTML(target: AnalyzeTarget, insights: RouteInsight[]): string {
  const sizes = new Map(target.chunks.map((chunk) => [chunk.file, chunk]))
  const sections = insights.map((route) => {
    const rows = route.chunks.map(({ file, loads }) => {
      const chunk = sizes.get(file)
      const share = Math.round((loads / route.loads) * 100)
      return `<tr><td><code>${escapeHTML(file)}</code>${chunk ? "" : " (not in this build)"}</td><td class="n">${share}%</td><td class="n">${chunk ? formatSize(chunk.bytes) : ""}</td><td class="n">${chunk ? formatSize(chunk.gzip) : ""}</td></tr>`
    })
    return `<h3>${escapeHTML(route.route)} <span>(${route.loads} ${route.loads === 1 ? "page load" : "page loads"})</span></h3><table><thead><tr><th>Chunk</th><th class="n">Loaded with the route</th><th class="n">Raw</th><th class="n">Gzip</th></tr></thead><tbody>${rows.join("")}</tbody></table>`
  })
  return `<h2>Chunks loaded per route</h2><p>From the client reports of <code>server.clientReports.chunks</code>: the share of a route's page loads that fetched each chunk.</p>${sections.join("") || "<p>The reports file holds no chunk reports.</p>"}`
}

/** The self-contained page of `--analyze=html`: one inline SVG treemap and the tables behind it, no script and no external URL. */
export function analyzeHTML(name: "client" | "server", target: AnalyzeTarget, insights?: RouteInsight[]): string {
  const title = `Hamur ${name} bundle`
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${STYLE}</style></head>
<body><h1>${title}</h1><p>${target.chunks.length} ${target.chunks.length === 1 ? "chunk" : "chunks"}, ${formatSize(target.bytes)} raw, ${formatSize(target.gzip)} gzip. Chunk, then package, then module, by raw size; hover a block for its size.</p>
${treemapSVG(target)}
<h2>Chunks</h2>${chunkTable(target)}${insights ? insightsHTML(target, insights) : ""}
</body></html>
`
}

export interface AnalyzeInput {
  mode: "html" | "json"
  /** The directory the report files go into, `<buildDir>/analyze`. */
  dir: string
  client: TargetInput
  server?: TargetInput
  insights?: RouteInsight[]
}

/** Writes the reports and returns their paths. */
export async function writeAnalyze({ mode, dir, client, server, insights }: AnalyzeInput): Promise<string[]> {
  await mkdir(dir, { recursive: true })
  const stats: AnalyzeStats = {
    client: await analyzeTarget(client),
    ...(server ? { server: await analyzeTarget(server) } : {}),
  }
  const files: Array<[string, string]> =
    mode === "json"
      ? [["stats.json", `${JSON.stringify(stats, null, 2)}\n`]]
      : [
          ["client.html", analyzeHTML("client", stats.client, insights)],
          ...(stats.server ? ([["server.html", analyzeHTML("server", stats.server)]] as Array<[string, string]>) : []),
        ]
  for (const [file, text] of files) await Bun.write(join(dir, file), text)
  return files.map(([file]) => resolve(dir, file))
}
