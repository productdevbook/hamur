import type { DataOf, Reads } from "../app/read.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3081 } from "../shared/diagnostics/client/HAMUR_E3081.ts"
import { HAMUR_E3082 } from "../shared/diagnostics/client/HAMUR_E3082.ts"
import { HAMUR_E3083 } from "../shared/diagnostics/client/HAMUR_E3083.ts"
import type { ReadRecord } from "../shared/page-reads.ts"
import type { KeptUnit, RenderEntry, RenderTree, ResolvedRoute } from "./types.ts"

export interface LevelSource {
  /** The whole tree of the page, also in a kept page and in a slot. */
  tree: RenderTree
  /** The id of the `RenderEntry` the component renders in. */
  id: string | undefined
  /** `payload.reads`: the values by the id of the level, of the kept page's own payload inside one; absent in a page the browser rendered by itself. */
  reads: Readonly<Record<string, unknown>> | undefined
  route: Pick<ResolvedRoute, "path" | "matched">
  /** Whether the library keeps the instance of `was` when `now` takes its place; without it, when they have the same `key` and the same id or component. */
  keeps?: (was: RenderEntry, now: RenderEntry) => boolean
}

const COVERING = /:(?:error|pending|(?:outlet-)?not-found)$/

/** The entries from the root of `tree` to `id`, through the outlets of the slots and the kept pages. */
function pathTo(tree: RenderTree, id: string): RenderEntry[] | undefined {
  const { components } = tree
  const at = components.findIndex((entry) => entry.id === id)
  if (at !== -1) return components.slice(0, at + 1)
  for (const [index, entry] of components.entries())
    for (const inner of [...Object.values(entry.outlets ?? {}), ...treesOf(entry.kept)]) {
      const below = pathTo(inner, id)
      if (below) return [...components.slice(0, index + 1), ...below]
    }
  for (const inner of treesOf(tree.kept)) {
    const below = pathTo(inner, id)
    if (below) return below
  }
  return undefined
}

const treesOf = (kept: KeptUnit[] = []): RenderTree[] => kept.map((unit) => unit.tree)

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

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

/** What a call gave last, and the entries from the root to its component's own at that time. */
interface LastData {
  data?: unknown
  path?: readonly RenderEntry[]
}

const keepsInstance = (was: RenderEntry, now: RenderEntry): boolean =>
  was.key === now.key && (was.id === now.id || was.component === now.component)

/**
 * What `useData(reads)` returns: the values of the nearest level, from the component's own outwards, whose reads are `reads`.
 * `last` is one object per call site, for a library that evaluates a component of the page being left against the next page's
 * tree before it removes the component: that component gets what the call gave last, one on screen only what its page holds.
 */
export function dataOfLevel<R extends Reads>(
  name: string,
  reads: R,
  { tree, id, reads: held, route, keeps = keepsInstance }: LevelSource,
  last?: LastData,
): DataOf<R> {
  const covering = id !== undefined && COVERING.test(id)
  const own = id === undefined ? undefined : pathTo(tree, id)
  // A boundary that caught a throw of the render leaves the entry of its page in the tree, and goes with that entry.
  const covered = covering && !own ? pathTo(tree, id.replace(COVERING, "")) : undefined
  const path = own ?? covered ?? []
  if (last?.path) {
    const was = last.path
    // The library removes a component when it does not keep every level from the root to its own.
    const onScreen = was.length === path.length && was.every((entry, at) => keeps(entry, path[at]!))
    if (!onScreen || (covered && covered.at(-1) !== was.at(-1))) return last.data as DataOf<R>
  }
  const level = (covering ? path.slice(0, -1) : path).findLast((entry) => sameReads(reads, entry.reads))
  if (!level) {
    const page = route.matched.at(-1)?.path ?? route.path
    if (covering) throw new DiagnosticError(HAMUR_E3083, { name, path: page })
    throw new DiagnosticError(HAMUR_E3082, { name, path: page, reads: Object.keys(reads).join(", ") })
  }
  const values = held?.[level.id]
  const names = Object.keys(reads)
  const absent = names.find((read) => !isObject(values) || !Object.hasOwn(values, read))
  if (absent !== undefined) {
    const reason = (read: string) =>
      level.reads![read]!.h === undefined ? "a function of app/" : level.reads![read]!.lazy ? "a lazy read" : undefined
    const local = names.find(reason)
    const where = local === undefined ? "on this page" : `for ${local}, ${reason(local)}`
    throw new DiagnosticError(HAMUR_E3081, { name, where })
  }
  const data = Object.fromEntries(names.map((read) => [read, (values as Record<string, unknown>)[read]])) as DataOf<R>
  if (last) Object.assign(last, { data, path })
  return data
}
