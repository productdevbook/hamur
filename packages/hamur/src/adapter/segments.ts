import { logClient } from "../app/client-log.ts"
import { APP_ROOT_ID } from "./types.ts"
import type { RenderTree, ResolvedRoute, RouteMatch } from "./types.ts"

interface MatchedPath {
  path: string
  params?: ResolvedRoute["params"]
  matched: ReadonlyArray<Pick<RouteMatch, "name" | "path">>
}

const warned = new Set<string>()

const segmentsOf = (path: string) => path.split("/").filter(Boolean)
const OPTIONAL = /^(?::(\w+)\?|\[\[(\w+)(?:=\w+)?\]\])$/
const GROUP_NAME = /(\([^()]*\))$/

/**
 * The path segments of `route` below the level of entry `entryId`, outermost first. The app root, the layout and
 * a level without a match see every segment; a template sees those below its folder; a page sees those below its pattern.
 * A pathless group (`name` ending in `(group)`, path of its parent) below the level is reported as `(group)` where it sits.
 * With `slot`, the same of the path that slot of the entry matched, and of an intercepted page the whole path; `outlets` are the
 * entry's slots. A slot that shows its default or nothing has none, as has a name with no slot, which `hamur dev` warns about.
 */
export function layoutSegments(
  route: MatchedPath,
  entryId: string | null | undefined,
  slot?: string,
  outlets?: Readonly<Record<string, { route?: MatchedPath; match?: MatchedPath }>> | null,
  dev = (import.meta as { dev?: boolean }).dev === true,
): string[] {
  if (slot !== undefined) {
    const shown = outlets && Object.hasOwn(outlets, slot) ? outlets[slot]! : undefined
    const key = `${entryId}:${slot}`
    if (dev && !shown && !warned.has(key)) {
      warned.add(key)
      logClient("warn", `Outlet name "${slot}" has no slot in ${entryId}`)
    }
    if (shown?.route) return layoutSegments(shown.route, APP_ROOT_ID)
    return shown?.match ? layoutSegments(shown.match, entryId) : []
  }
  if (entryId === null || entryId === undefined) return []
  const url = segmentsOf(route.path)
  const { matched, params } = route
  /** How many segments of the URL `pattern` takes: an optional param that is absent takes none. */
  const depthOf = (pattern: string) =>
    segmentsOf(pattern).filter((text) => {
      const [, inPath, inFolder] = OPTIONAL.exec(text) ?? []
      const name = inPath ?? inFolder
      return name === undefined || !params || name in params
    }).length
  let level = -1
  let depth = 0
  if (entryId.startsWith("template:")) depth = depthOf(entryId.slice("template:".length))
  else if (entryId !== APP_ROOT_ID && !entryId.startsWith("layout:")) {
    const colon = entryId.indexOf(":")
    const name = colon === -1 ? entryId : entryId.slice(0, colon)
    level = matched.findIndex((match) => match.name === name)
    if (level !== -1) depth = depthOf(matched[level]!.path)
  }
  const groups = new Map<number, string[]>()
  for (let index = level + 1; index < matched.length; index++) {
    const match = matched[index]!
    const group = GROUP_NAME.exec(match.name)?.[1]
    if (group === undefined) continue
    const at = depthOf(match.path)
    groups.set(at, [...(groups.get(at) ?? []), group])
  }
  const out: string[] = []
  for (let at = depth; at <= url.length; at++) {
    out.push(...(groups.get(at) ?? []))
    if (at < url.length) out.push(url[at]!)
  }
  return out
}

/** The layout `tree` renders and its props; `{ name: false, props: {} }` when it renders none. */
export function layoutOf(tree: Pick<RenderTree, "components">): {
  name: string | false
  props: Record<string, unknown>
} {
  const entry = tree.components.find((item) => item.id.startsWith("layout:"))
  return entry ? { name: entry.id.slice("layout:".length), props: entry.props ?? {} } : { name: false, props: {} }
}
