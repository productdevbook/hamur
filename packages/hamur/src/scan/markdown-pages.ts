import { splitFrontmatter } from "../markdown/frontmatter.ts"
import type { RouteRecord } from "./types.ts"
import type { Adapter } from "../adapter/types.ts"
import { ScanError } from "./pages.ts"

export const MARKDOWN_EXTENSION = ".md"

export const isMarkdownPage = (file: string): boolean => file.endsWith(MARKDOWN_EXTENSION)

const kindOf = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

/** The `meta` export of a Markdown page: every key of frontmatter `meta`, and frontmatter `layout` when it sets one. */
export function markdownPageMeta(frontmatter: Record<string, unknown>, shown: string): Record<string, unknown> {
  const { layout, meta = {} } = frontmatter
  if (meta === null || typeof meta !== "object" || Array.isArray(meta))
    throw new ScanError("HAMUR_E1114", `frontmatter meta must be a mapping (got ${kindOf(meta)})`, { at: shown })
  if ("head" in meta && (frontmatter.title !== undefined || frontmatter.description !== undefined))
    throw new ScanError("HAMUR_E1115", `set the title in frontmatter title or in meta.head, not both`, { at: shown })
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
  const { frontmatter } = splitFrontmatter(source, (text) => Bun.YAML.parse(text), shown)
  return metaExport(markdownPageMeta(frontmatter, shown))
}

/** The text the scan reads of a page file: a Markdown page's `meta` export, any other file as written. */
export function pageSourceOf(file: string, source: string, shown: string): string {
  return isMarkdownPage(file) ? markdownMetaSource(source, shown) : source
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
    throw new ScanError("HAMUR_E1116", `Markdown pages need an adapter with markdownComponent; ${label} has none`)
}

/** The Markdown page files of `routes`, by absolute path. */
export function markdownPageFiles(routes: RouteRecord[]): Set<string> {
  return new Set(records(routes).flatMap((route) => (isMarkdownPage(route.file) ? [route.file] : [])))
}
