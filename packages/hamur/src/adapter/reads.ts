import type { DataOf, Reads } from "../app/read.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3081 } from "../shared/diagnostics/client/HAMUR_E3081.ts"
import { HAMUR_E3082 } from "../shared/diagnostics/client/HAMUR_E3082.ts"
import { HAMUR_E3083 } from "../shared/diagnostics/client/HAMUR_E3083.ts"
import type { ReadRecord } from "../shared/page-reads.ts"
import type { RenderEntry, RenderTree, ResolvedRoute } from "./types.ts"

/** What `useData(reads)` of an adapter that does not give the data calls, `name` being the function as the adapter spells it. */
export function dataOfReads(name: string): never {
  throw new DiagnosticError(HAMUR_E3081, { name, where: "in this adapter" })
}

export interface LevelSource {
  tree: RenderTree
  /** The id of the `RenderEntry` the component renders in. */
  id: string | undefined
  /** `payload.data`. */
  data: Readonly<Record<string, unknown>>
  route: Pick<ResolvedRoute, "path" | "matched">
}

const COVERING = /:(?:error|pending|(?:outlet-)?not-found)$/

/** The entries from the root of `tree` to `id`, through the outlets of the slots. */
function pathTo(tree: RenderTree, id: string): RenderEntry[] | undefined {
  const { components } = tree
  const at = components.findIndex((entry) => entry.id === id)
  if (at !== -1) return components.slice(0, at + 1)
  for (const [index, entry] of components.entries())
    for (const outlet of Object.values(entry.outlets ?? {})) {
      const below = pathTo(outlet, id)
      if (below) return [...components.slice(0, index + 1), ...below]
    }
  return undefined
}

/** The levels above a component that stands in the place of a page, whose own data may be missing. */
function levelsAbove(tree: RenderTree, id: string): RenderEntry[] {
  // A boundary that caught a throw of the render leaves the entry of its page in the tree.
  const path = pathTo(tree, id) ?? pathTo(tree, id.replace(COVERING, "")) ?? []
  return path.slice(0, -1)
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

const isPlain = (value: unknown): boolean => {
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Whether two inputs are the same literals; a key without a value is as good as none. */
function sameInput(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => sameInput(a[key], b[key]))
}

function sameReads(reads: Reads, records: RenderEntry["reads"]): boolean {
  if (!records) return false
  const names = Object.keys(reads)
  return (
    names.length === Object.keys(records).length &&
    names.every((name) => {
      const record: ReadRecord | undefined = Object.hasOwn(records, name) ? records[name] : undefined
      const { fn, input, lazy } = reads[name]!
      const id = (fn as { id?: string }).id || undefined
      return record !== undefined && record.h === id && lazy === (record.lazy === true) && sameInput(input, record.i)
    })
  )
}

/** What `useData(reads)` returns: the values of the nearest level, from the component's own outwards, whose reads are `reads`. */
export function dataOfLevel<R extends Reads>(
  name: string,
  reads: R,
  { tree, id, data, route }: LevelSource,
): DataOf<R> {
  const covering = id !== undefined && COVERING.test(id)
  const path = id === undefined ? [] : covering ? levelsAbove(tree, id) : (pathTo(tree, id) ?? [])
  const level = path.findLast((entry) => sameReads(reads, entry.reads))
  if (!level) {
    const page = route.matched.at(-1)?.path ?? route.path
    if (covering) throw new DiagnosticError(HAMUR_E3083, { name, path: page })
    throw new DiagnosticError(HAMUR_E3082, { name, path: page, reads: Object.keys(reads).join(", ") })
  }
  const values = data[level.id]
  const names = Object.keys(reads)
  const absent = names.find((read) => !isObject(values) || !Object.hasOwn(values, read))
  if (absent !== undefined) {
    const local = names.find((read) => level.reads![read]!.h === undefined)
    const where =
      local !== undefined
        ? `for ${local}, a function of app/`
        : isPlain(values ?? {})
          ? "for a page the browser renders by itself"
          : "beside a load file that does not return a plain object"
    throw new DiagnosticError(HAMUR_E3081, { name, where })
  }
  return Object.fromEntries(names.map((read) => [read, (values as Record<string, unknown>)[read]])) as DataOf<R>
}
