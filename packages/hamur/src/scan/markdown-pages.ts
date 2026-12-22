import { relative, sep } from "node:path"
import { splitFrontmatter } from "../markdown/frontmatter.ts"
import type { RouteRecord } from "./types.ts"
import type { Adapter } from "../adapter/types.ts"
import { ScanError } from "./pages.ts"
import { closing, mask } from "../build/source-scan.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export const MARKDOWN_EXTENSION = ".md"

export const MDX_EXTENSION = ".mdx"

export const isMarkdownPage = (file: string): boolean => file.endsWith(MARKDOWN_EXTENSION)

export const isMdxPage = (file: string): boolean => file.endsWith(MDX_EXTENSION)

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/
const ESM_START = /^(?:import|export) /
const esmScanner = new Bun.Transpiler({ loader: "tsx" })

const kindOf = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

/** The `meta` export of a Markdown page: every key of frontmatter `meta`, and frontmatter `layout` when it sets one. */
export function markdownPageMeta(frontmatter: Record<string, unknown>, shown: string): Record<string, unknown> {
  const { layout, meta = {} } = frontmatter
  if (meta === null || typeof meta !== "object" || Array.isArray(meta))
    throw new ScanError("HAMUR_E1114", diagnostic("HAMUR_E1114", { kind: kindOf(meta) }), { at: shown })
  const head = (meta as { head?: unknown }).head
  if (typeof head === "object" && head !== null) {
    const { title, meta: tags } = head as { title?: unknown; meta?: unknown }
    if (frontmatter.title !== undefined && title !== undefined)
      throw new ScanError("HAMUR_E1115", diagnostic("HAMUR_E1115", { field: "title", head: "title" }), { at: shown })
    if (
      frontmatter.description !== undefined &&
      Array.isArray(tags) &&
      tags.some((tag) => typeof tag === "object" && tag !== null && (tag as { name?: unknown }).name === "description")
    )
      throw new ScanError("HAMUR_E1115", diagnostic("HAMUR_E1115", { field: "description", head: "meta" }), {
        at: shown,
      })
  }
  return { ...meta, ...(layout === undefined ? {} : { layout }) }
}

/** `export const meta = { … };` with plain top-level keys, as a page file writes it, so the scan's readers read it as one. */
export function metaExport(meta: Record<string, unknown>): string {
  const entries = Object.entries(meta).map(
    ([key, value]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${JSON.stringify(value)}`,
  )
  return `export const meta = ${entries.length ? `{ ${entries.join(", ")} }` : "{}"};\n`
}

/** What the scan reads of a Markdown page in place of its text: the `meta` export its page module has. */
export function markdownMetaSource(source: string, shown: string): string {
  const { frontmatter } = splitFrontmatter("app", source, (text) => Bun.YAML.parse(text), shown)
  return metaExport(markdownPageMeta(frontmatter, shown))
}

function parses(code: string): boolean {
  try {
    esmScanner.scan(code)
    return true
  } catch {
    return false
  }
}

/** The blank line, or the end of `lines`, that ends the ESM of `start`: as in MDX the first one up to which the code parses. The first of all when none does, which MDX's own compile reports. */
function esmEnd(lines: string[], start: number, before: string[]): number {
  let first: number | undefined
  for (let end = start + 1; end <= lines.length; end++) {
    if (end < lines.length && lines[end]!.trim() !== "") continue
    first ??= end
    if (parses([...before, ...lines.slice(start, end)].join("\n"))) return end
  }
  return first!
}

/** The last line of the `{…}` that opens line `start`, whose `import` and `export` lines are no ESM, such as those of a comment; `start` when that line opens none. */
function expressionEnd(lines: string[], start: number): number {
  if (!/^\s*\{/.test(lines[start]!)) return start
  const rest = lines.slice(start).join("\n")
  if (!/\n(?:import|export) /.test(rest)) return start
  const open = rest.indexOf("{")
  const close = closing(mask(rest, { jsx: true }), open)
  if (close === -1 || !parses(`[${rest.slice(open + 1, close)}\n]`)) return start
  return start + rest.slice(0, close).split("\n").length - 1
}

/** The ESM of an MDX body at its own lines, every other line empty: from each `import` or `export` line outside a code block and a `{…}` to where MDX ends it. */
function mdxEsm(body: string): string {
  const lines = body.split(/\r?\n/)
  const esm = lines.map(() => "")
  let fence: string | undefined
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at]!
    const marker = FENCE.exec(line)
    if (fence !== undefined) {
      if (marker && marker[1]![0] === fence[0] && marker[1]!.length >= fence.length && marker[2]!.trim() === "")
        fence = undefined
    } else if (marker) fence = marker[1]
    else if (ESM_START.test(line)) {
      const end = esmEnd(lines, at, esm.slice(0, at))
      for (; at < end; at++) esm[at] = lines[at]!
    } else at = expressionEnd(lines, at)
  }
  return esm.join("\n")
}

/** The ESM of an MDX file at the lines of the file. */
export const mdxScript = (source: string): string => mdxEsm(splitFrontmatter("app", source, () => ({})).body)

/** The ESM of an MDX file, its frontmatter left out unread, scanned; `undefined` when it does not parse, which MDX's own compile reports. */
function scanMdxEsm(source: string): ReturnType<Bun.Transpiler["scan"]> | undefined {
  try {
    return esmScanner.scan(mdxScript(source))
  } catch {
    return undefined
  }
}

/** The export names of an MDX file's own ESM. */
export const mdxExportNames = (source: string): string[] => scanMdxEsm(source)?.exports ?? []

/** An MDX page's `meta` export as for a Markdown page; an `export const meta` of its own, outside a code block, fails. */
export function mdxMetaSource(source: string, shown: string): string {
  const { frontmatter } = splitFrontmatter("app", source, (text) => Bun.YAML.parse(text), shown)
  if (mdxExportNames(source).includes("meta"))
    throw new ScanError("HAMUR_E1266", diagnostic("HAMUR_E1266", {}), {
      at: shown,
    })
  return metaExport(markdownPageMeta(frontmatter, shown))
}

/** The text the scan reads of a page file: a Markdown or MDX page's `meta` export, any other file as written. */
export function pageSourceOf(file: string, source: string, shown: string): string {
  return isMarkdownPage(file)
    ? markdownMetaSource(source, shown)
    : isMdxPage(file)
      ? mdxMetaSource(source, shown)
      : source
}

const records = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...records(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...records(slot.routes), ...records(slot.intercepts)]),
  ])

/** A Markdown page needs the adapter's `markdownComponent`. */
export function checkMarkdownPages(
  routes: RouteRecord[],
  adapter: Adapter,
  label = `@hamur/adapter-${adapter.name}`,
): void {
  if (adapter.markdownComponent) return
  if (records(routes).some((route) => isMarkdownPage(route.file)))
    throw new ScanError("HAMUR_E1116", diagnostic("HAMUR_E1116", { label }))
}

/** An MDX page needs the adapter's `mdx`. */
export function checkMdxPages(
  routes: RouteRecord[],
  adapter: Adapter,
  rootDir: string,
  label = `@hamur/adapter-${adapter.name}`,
): void {
  if (adapter.mdx) return
  const page = records(routes).find((route) => isMdxPage(route.file))
  if (page)
    throw new ScanError("HAMUR_E1265", diagnostic("HAMUR_E1265", { label }), {
      at: relative(rootDir, page.file).split(sep).join("/"),
    })
}

/** The Markdown page files of `routes`, by absolute path. */
export function markdownPageFiles(routes: RouteRecord[]): Set<string> {
  return new Set(records(routes).flatMap((route) => (isMarkdownPage(route.file) ? [route.file] : [])))
}
