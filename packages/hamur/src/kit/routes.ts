import { basename, extname } from "node:path"
import { readLiterals, setReadLiterals } from "../scan/page-meta.ts"
import type { RouteRecord, RouteSlot } from "../scan/types.ts"

const indexes = new WeakSet<RouteRecord>()

/** The route name of a pattern, as the scanner names a page file: segments joined by `-`, params by their names, `index` for `/`. */
function nameOf(path: string): string {
  const parts = path.split("/").filter(Boolean)
  return (
    parts
      .map((segment) => segment.replace(/\\(.)|\*\*:|[:?]/g, (_, escaped: string | undefined) => escaped ?? ""))
      .join("-") || "index"
  )
}

function joinPath(base: string, path: string): string {
  if (base === "") return path
  const rest = path.replace(/^\/+/, "")
  return rest === "" ? base : `${base.replace(/\/+$/, "")}/${rest}`
}

function copy(record: RouteRecord, changes: Partial<RouteRecord>): RouteRecord {
  const next = { ...record, ...changes }
  if (indexes.has(record)) indexes.add(next)
  setReadLiterals(next, readLiterals(record))
  return next
}

/** `records` below `base`: a relative path (no leading `/`) is joined to it, and with `every` an absolute one too; the name takes the base's part. */
function under(base: string, records: RouteRecord[], every: boolean): RouteRecord[] {
  const part = nameOf(base)
  return records.map((record) => {
    if (!every && record.path.startsWith("/")) return record
    const slots =
      record.slots &&
      Object.fromEntries(
        Object.entries(record.slots).map(([name, slot]): [string, RouteSlot] => [
          name,
          { ...slot, routes: under(base, slot.routes, every), intercepts: under(base, slot.intercepts, every) },
        ]),
      )
    return copy(record, {
      path: joinPath(base, record.path),
      name: record.name === "index" ? part : part === "index" ? record.name : `${part}-${record.name}`,
      children: under(base, record.children, every),
      ...(slots ? { slots } : {}),
    })
  })
}

/** An `index()` record below a page is named `<parent>-index`, as `parent/index.<ext>` is; a pathless layout between them adds nothing. */
function nameIndexes(children: RouteRecord[]): void {
  for (const child of children) {
    if (indexes.has(child)) {
      child.name = `${child.name}-index`
      indexes.delete(child)
    } else if (child.pathless) nameIndexes(child.children)
  }
}

/** A route at `path` rendering `file` (relative to `srcDir`, or absolute); children with a relative path are below it. */
export function route(path: string, file: string, children: RouteRecord[] = []): RouteRecord {
  const below = under(path, children, false)
  nameIndexes(below)
  return { name: nameOf(path), path, file, children: below }
}

/** The route at its parent's path, as `parent/index.<ext>` is. */
export function index(file: string): RouteRecord {
  const record: RouteRecord = { name: "index", path: "", file, children: [] }
  indexes.add(record)
  return record
}

function grouped(name: string, records: RouteRecord[]): RouteRecord[] {
  return records.map((record) =>
    copy(record, { groups: [name, ...(record.groups ?? [])], children: grouped(name, record.children) }),
  )
}

/** A pathless layout `file` around `children`, named after the file as a `(group).<ext>` is after its folder. */
export function group(file: string, children: RouteRecord[]): RouteRecord {
  const name = basename(file, extname(file)).replace(/^\((.*)\)$/, "$1")
  return { name: `(${name})`, path: "", file, pathless: true, children: grouped(name, children) }
}

/** `children` with `path` before each of their paths, absolute or relative. */
export function prefix(path: string, children: RouteRecord[]): RouteRecord[] {
  return under(path, children, true)
}

/** The table `app/routes.ts` returned, its relative top-level paths below `/`. */
export function rootRoutes(records: RouteRecord[]): RouteRecord[] {
  return under("/", records, false)
}
