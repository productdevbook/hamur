import { QueryError, type CollectionQueryBuilder, type QueryResult } from "./query.ts"
import type { ContentEntry } from "../types.ts"

/** One node of the tree `queryCollectionNavigation` returns. */
export interface NavigationItem {
  title: string
  path: string
  stem: string
  icon?: string
  children?: NavigationItem[]
  [field: string]: unknown
}

type Row = Record<string, unknown>

interface TreeNode {
  segment: string
  stem: string
  index?: Row
  pages: Array<{ segment: string; row: Row }>
  dirs: Map<string, TreeNode>
  rows: Row[]
  data?: Row
}

const PREFIX = /^(\d+)\./
const BASE_KEYS = new Set(["title", "path", "stem", "icon", "children"])

const isRecord = (value: unknown): value is Row => value !== null && typeof value === "object" && !Array.isArray(value)
const strip = (segment: string): string => segment.replace(PREFIX, "")

function humanize(segment: string): string {
  const text = strip(segment).replace(/-/g, " ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function newNode(segment: string, stem: string): TreeNode {
  return { segment, stem, pages: [], dirs: new Map(), rows: [] }
}

function rankOf(segment: string, data: Row | undefined): number | undefined {
  if (typeof data?.order === "number") return data.order
  const prefix = PREFIX.exec(segment)
  return prefix ? Number(prefix[1]) : undefined
}

function compareRank(
  a: { segment: string; rank: number | undefined },
  b: { segment: string; rank: number | undefined },
): number {
  if (a.rank !== undefined && b.rank === undefined) return -1
  if (a.rank === undefined && b.rank !== undefined) return 1
  if (a.rank !== undefined && a.rank !== b.rank!) return a.rank - b.rank!
  return a.segment < b.segment ? -1 : a.segment > b.segment ? 1 : 0
}

function extras(target: NavigationItem, source: Row | undefined, fields: readonly string[]): void {
  if (!source) return
  for (const field of fields) {
    const head = field.split(".")[0]!
    if (!BASE_KEYS.has(head) && source[head] !== null && source[head] !== undefined)
      target[head] = structuredClone(source[head])
  }
}

const navOf = (row: Row | undefined): Row => (isRecord(row?.navigation) ? (row!.navigation as Row) : {})
const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined)

function pathOfDir(node: TreeNode, depth: number): string {
  const row = node.rows[0]!
  const stemSegments = String(row.stem).split("/")
  const own = strip(stemSegments.at(-1)!) === "index" ? stemSegments.length - 1 : stemSegments.length
  const segments = String(row.path).split("/").filter(Boolean)
  const prefix = segments.length - own
  return prefix >= 0 && segments.length >= prefix + depth
    ? `/${segments.slice(0, prefix + depth).join("/")}`
    : `/${node.stem.split("/").map(strip).join("/")}`
}

function leaf(row: Row, segment: string, fields: readonly string[]): NavigationItem {
  const nav = navOf(row)
  const item: NavigationItem = { title: "", path: "", stem: "" }
  extras(item, row, fields)
  item.title = text(nav.title) ?? text(row.title) ?? humanize(segment)
  item.path = String(row.path)
  item.stem = String(row.stem)
  const icon = text(nav.icon)
  if (icon !== undefined) item.icon = icon
  return item
}

function itemsOf(node: TreeNode, depth: number, fields: readonly string[]): NavigationItem[] {
  const entries: Array<{ segment: string; rank: number | undefined; item: NavigationItem }> = []
  for (const { segment, row } of node.pages) {
    if (row.navigation !== false)
      entries.push({ segment, rank: rankOf(segment, undefined), item: leaf(row, segment, fields) })
  }
  for (const dir of node.dirs.values()) {
    if (dir.index?.navigation === false) continue
    const children = itemsOf(dir, depth + 1, fields)
    if (!dir.index && !children.length) continue
    const nav = navOf(dir.index)
    const item: NavigationItem = { title: "", path: "", stem: "" }
    extras(item, dir.index, fields)
    extras(item, dir.data, fields)
    item.title = text(dir.data?.title) ?? text(nav.title) ?? text(dir.index?.title) ?? humanize(dir.segment)
    item.path = dir.index ? String(dir.index.path) : pathOfDir(dir, depth + 1)
    item.stem = dir.stem
    const icon = text(dir.data?.icon) ?? text(nav.icon)
    if (icon !== undefined) item.icon = icon
    if (children.length) item.children = children
    entries.push({ segment: dir.segment, rank: rankOf(dir.segment, dir.data), item })
  }
  return entries.toSorted(compareRank).map(({ item }) => item)
}

/** The tree of a page collection's rows `{ stem, path, title, navigation, navigationDirs, ...extra }`. */
export function buildNavigation(rows: readonly Row[], fields: readonly string[] = []): NavigationItem[] {
  const root = newNode("", "")
  for (const row of rows) {
    const segments = String(row.stem).split("/")
    let node = root
    segments.slice(0, -1).forEach((segment, index) => {
      let next = node.dirs.get(segment)
      if (!next) node.dirs.set(segment, (next = newNode(segment, segments.slice(0, index + 1).join("/"))))
      next.rows.push(row)
      const data = isRecord(row.navigationDirs) ? row.navigationDirs[next.stem] : undefined
      if (isRecord(data)) next.data = { ...next.data, ...data }
      node = next
    })
    const last = segments.at(-1)!
    if (strip(last) === "index") node.index = row
    else node.pages.push({ segment: last, row })
  }
  const items = itemsOf(root, 0, fields)
  if (root.index && root.index.navigation !== false) items.unshift(leaf(root.index, "index", fields))
  return items
}

/** What `queryCollectionNavigation` runs: one `select` query, then the tree. */
export async function navigationOf(
  query: () => CollectionQueryBuilder,
  extraFields: readonly string[] = [],
): Promise<NavigationItem[]> {
  if (!Array.isArray(extraFields) || !extraFields.every((field) => typeof field === "string"))
    throw new QueryError("queryCollectionNavigation: extraFields must be an array of field names")
  const rows = await query()
    .select("stem", "path", "title", "navigation", "navigationDirs", ...extraFields)
    .all()
  return buildNavigation(rows as Row[], extraFields)
}

export interface SurroundingsOptions<F extends string = never> {
  /** How many entries before the path; default 1. */
  before?: number
  /** How many entries after the path; default 1. */
  after?: number
  /** Fields returned next to `id` and `path`. */
  fields?: F[]
}

const count = (value: unknown, name: string): number => {
  if (value === undefined) return 1
  if (!Number.isSafeInteger(value) || (value as number) < 0)
    throw new QueryError(`queryCollectionItemSurroundings: ${name} must be a non-negative integer`)
  return value as number
}

/** `[...previous, ...next]` around `path` in the collection's order, `null` where there is none. */
export async function surroundingsOf<T = ContentEntry, F extends string = never>(
  query: () => CollectionQueryBuilder<T>,
  path: string,
  options: SurroundingsOptions<F> = {},
): Promise<Array<QueryResult<T, "path" | F> | null>> {
  const before = count(options.before, "before")
  const after = count(options.after, "after")
  const fields: string[] = options.fields ?? []
  if (!Array.isArray(fields))
    throw new QueryError("queryCollectionItemSurroundings: fields must be an array of field names")
  const rows = (await query()
    .select("path", ...fields)
    .all()) as unknown as Array<QueryResult<T, "path" | F>>
  const at = rows.findIndex((row) => (row as unknown as Row).path === path)
  const around = (from: number, to: number): Array<QueryResult<T, "path" | F> | null> =>
    Array.from({ length: to - from }, (_, index) => (at < 0 ? null : (rows[at + from + index] ?? null)))
  return [...around(-before, 0), ...around(1, after + 1)]
}

function walk(
  items: readonly NavigationItem[],
  path: string,
  trail: NavigationItem[] = [],
): NavigationItem[] | undefined {
  for (const item of items) {
    if (item.path === path) return [...trail, item]
    const found = item.children && walk(item.children, path, [...trail, item])
    if (found) return found
  }
  return undefined
}

const bare = ({ children: _, ...item }: NavigationItem): NavigationItem => item

/** The title of the parent of the item at `path`; `undefined` at the top level or for an unknown path. */
export function findPageHeadline(tree: readonly NavigationItem[], path: string): string | undefined {
  return walk(tree, path)?.at(-2)?.title
}

/** The items from the top level down to the one at `path`, each without its `children`; empty for an unknown path. */
export function findPageBreadcrumb(tree: readonly NavigationItem[], path: string): NavigationItem[] {
  return (walk(tree, path) ?? []).map(bare)
}

/** The children of the item at `path`; empty for a leaf or an unknown path. */
export function findPageChildren(tree: readonly NavigationItem[], path: string): NavigationItem[] {
  return walk(tree, path)?.at(-1)?.children ?? []
}

/** The items beside the one at `path`, itself left out; empty for an unknown path. */
export function findPageSiblings(tree: readonly NavigationItem[], path: string): NavigationItem[] {
  const trail = walk(tree, path)
  if (!trail) return []
  const parent = trail.at(-2)
  return (parent ? parent.children! : tree).filter((item) => item.path !== path)
}
