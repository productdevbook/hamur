import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { RoutesManifest } from "../build/routes-manifest.ts"
import { createRouter, expandOptional } from "../router/index.ts"
import { diagnostic, type DiagnosticCode } from "../shared/diagnostics/index.ts"

export interface AuditFinding {
  rule: string
  code: DiagnosticCode
  path: string
  message: string
  /** The page's source file from `.hamur/routes.json`, relative to the root; none without the manifest or a match. */
  file?: string
}

const CODES: Record<string, DiagnosticCode> = {
  "title-missing": "HAMUR_W0240",
  "description-missing": "HAMUR_W0241",
  "title-duplicate": "HAMUR_W0242",
  "description-duplicate": "HAMUR_W0243",
  "description-length": "HAMUR_W0244",
  "lang-missing": "HAMUR_W0245",
  "canonical-missing": "HAMUR_W0246",
  "img-alt-missing": "HAMUR_W0247",
  "h1-count": "HAMUR_W0248",
  "noindex-in-sitemap": "HAMUR_W0249",
}

export interface AuditReport {
  pages: number
  findings: AuditFinding[]
}

interface Page {
  path: string
  title: string
  description: string | undefined
  lang: boolean
  canonical: boolean
  noindex: boolean
  redirect: boolean
  missingAlt: string[]
  h1: number
}

const RULES = [
  "title-missing",
  "description-missing",
  "title-duplicate",
  "description-duplicate",
  "description-length",
  "lang-missing",
  "canonical-missing",
  "img-alt-missing",
  "h1-count",
  "noindex-in-sitemap",
]
const INERT = /<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi
const TAG = /<([a-zA-Z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
const NAMED: Record<string, string> = { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", nbsp: " " }

const decode = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex?: string, dec?: string, name?: string) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole
    const code = Number.parseInt((hex ?? dec)!, hex ? 16 : 10)
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

function attributes(source: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [, name, quoted, single, bare] of source.matchAll(ATTRIBUTE)) {
    const key = name!.toLowerCase()
    if (!found.has(key)) found.set(key, decode(quoted ?? single ?? bare ?? ""))
  }
  return found
}

function scan(path: string, html: string): Page {
  const source = html.replace(INERT, (match) => " ".repeat(match.length))
  const page: Page = {
    path,
    title: "",
    description: undefined,
    lang: false,
    canonical: false,
    noindex: false,
    redirect: false,
    missingAlt: [],
    h1: 0,
  }
  const headEnd = source.search(/<\/head\s*>/i)
  let titleSeen = false
  for (const match of source.matchAll(TAG)) {
    const name = match[1]!.toLowerCase()
    const attrs = attributes(match[2]!)
    if (name === "html") page.lang = (attrs.get("lang") ?? "").trim() !== ""
    else if (name === "h1") page.h1++
    else if (name === "img") {
      if (!attrs.has("alt")) page.missingAlt.push(attrs.get("src") ?? "")
    } else if (name === "link") {
      if ((attrs.get("rel") ?? "").toLowerCase().split(/\s+/).includes("canonical")) page.canonical = true
    } else if (name === "meta") {
      const meta = (attrs.get("name") ?? "").toLowerCase()
      const content = attrs.get("content") ?? ""
      if (meta === "description" && page.description === undefined) page.description = content.trim()
      else if ((meta === "robots" || meta === "googlebot") && /\bnoindex\b/i.test(content)) page.noindex = true
      else if ((attrs.get("http-equiv") ?? "").toLowerCase() === "refresh") page.redirect = true
    } else if (name === "title" && !titleSeen && (headEnd === -1 || match.index! < headEnd)) {
      titleSeen = true
      const end = source.slice(match.index! + match[0].length).search(/<\/title\s*>/i)
      if (end !== -1)
        page.title = decode(source.slice(match.index! + match[0].length, match.index! + match[0].length + end)).trim()
    }
  }
  return page
}

function pagePath(file: string): string {
  const path = `/${file.replace(/\\/g, "/").replace(/\.html$/, "")}`
  return path === "/index" ? "/" : path.endsWith("/index") ? path.slice(0, -"/index".length) : path
}

const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path)

async function sitemapPaths(publicDir: string): Promise<Set<string>> {
  const paths = new Set<string>()
  for (const name of await readdir(publicDir)) {
    if (!/^sitemap.*\.xml$/.test(name)) continue
    const xml = await Bun.file(join(publicDir, name)).text()
    for (const [, loc] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
      try {
        paths.add(normalize(new URL(decode(loc!), "http://x").pathname))
      } catch {}
    }
  }
  return paths
}

/** The source file of the page whose pattern matches a path, as the router matches; none for a path no page matches. */
async function pageSources(root: string): Promise<(path: string) => string | undefined> {
  const manifest = (await Bun.file(join(root, ".hamur/routes.json"))
    .json()
    .catch(() => undefined)) as RoutesManifest | undefined
  if (!Array.isArray(manifest?.pages)) return () => undefined
  const router = createRouter<string>()
  for (const { path, file } of manifest.pages) {
    try {
      for (const pattern of expandOptional(path)) router.insert(pattern, file)
    } catch {}
  }
  return (path) => router.match(path)?.data
}

/** The rules over every prerendered page of `<root>/.output/public`; reads files only. */
export async function auditSite(root: string): Promise<AuditReport | undefined> {
  const publicDir = join(root, ".output/public")
  const files = ((await readdir(publicDir, { recursive: true }).catch(() => [])) as string[])
    .map((file) => file.replace(/\\/g, "/"))
    .filter((file) => file.endsWith(".html") && file !== "200.html" && file !== "404.html")
  const pages: Page[] = []
  for (const file of files.sort()) {
    const page = scan(pagePath(file), await Bun.file(join(publicDir, file)).text())
    if (!page.redirect) pages.push(page)
  }
  if (!pages.length) return undefined
  pages.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const listed = await sitemapPaths(publicDir).catch(() => new Set<string>())
  const findings: AuditFinding[] = []
  const add = (rule: string, path: string, message: string) =>
    findings.push({ rule, code: CODES[rule]!, path, message })
  for (const page of pages) {
    const { path } = page
    if (page.title === "") add("title-missing", path, diagnostic("HAMUR_W0240", { path }))
    if (!page.description) add("description-missing", path, diagnostic("HAMUR_W0241", { path }))
    else {
      const length = [...page.description].length
      if (length < 50 || length > 160) add("description-length", path, diagnostic("HAMUR_W0244", { path, n: length }))
    }
    if (!page.lang) add("lang-missing", path, diagnostic("HAMUR_W0245", { path }))
    if (!page.canonical) add("canonical-missing", path, diagnostic("HAMUR_W0246", { path }))
    for (const src of new Set(page.missingAlt)) add("img-alt-missing", path, diagnostic("HAMUR_W0247", { path, src }))
    if (page.h1 !== 1) add("h1-count", path, diagnostic("HAMUR_W0248", { path, n: page.h1 }))
    if (page.noindex && listed.has(normalize(path)))
      add("noindex-in-sitemap", path, diagnostic("HAMUR_W0249", { path }))
  }
  for (const [rule, read] of [
    ["title-duplicate", (page: Page) => page.title],
    ["description-duplicate", (page: Page) => page.description ?? ""],
  ] as const) {
    const groups = new Map<string, string[]>()
    for (const page of pages) {
      const value = read(page)
      if (value !== "") groups.set(value, [...(groups.get(value) ?? []), page.path])
    }
    for (const [value, paths] of groups)
      if (paths.length > 1)
        add(
          rule,
          paths[0]!,
          rule === "title-duplicate"
            ? diagnostic("HAMUR_W0242", { title: value, paths: paths.join(", ") })
            : diagnostic("HAMUR_W0243", { description: value, paths: paths.join(", ") }),
        )
  }
  const order = (finding: AuditFinding) =>
    pages.findIndex((page) => page.path === finding.path) * RULES.length + RULES.indexOf(finding.rule)
  findings.sort((a, b) => order(a) - order(b))
  const fileOf = await pageSources(root)
  for (const finding of findings) {
    const file = fileOf(finding.path)
    if (file !== undefined) finding.file = file
  }
  return { pages: pages.length, findings }
}

export function formatAudit({ pages, findings }: AuditReport): string {
  return [
    `hamur seo audit: ${pages} page${pages === 1 ? "" : "s"}, ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
    ...findings.map((finding) => finding.message),
  ].join("\n")
}
