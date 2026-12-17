import {
  APP_ROOT_ID,
  type KeptUnit,
  type RenderEntry,
  type RenderTree,
  type ResolvedRoute,
  type RouteMatch,
} from "../adapter/types.ts"
import { parsePagePath } from "../router/index.ts"

/** Config `app.keepalive`; `true` is `{ max: 10 }`. */
export type KeepAliveOption = boolean | { max?: number }

export const DEFAULT_KEEPALIVE_MAX = 10

/** The kept units an app holds at most. */
export function keepAliveMax(option: KeepAliveOption | undefined): number {
  return typeof option === "object" && option.max !== undefined ? option.max : DEFAULT_KEEPALIVE_MAX
}

/** Whether a route keeps its pages: `meta.keepalive` (merged), unset the app's. */
export function keepsAlive(meta: { keepalive?: unknown }, option: KeepAliveOption | undefined): boolean {
  return typeof meta.keepalive === "boolean" ? meta.keepalive : option !== undefined && option !== false
}

export const isFrame = (entry: RenderEntry) => entry.id === APP_ROOT_ID || entry.id.startsWith("layout:")
const isPage = (entry: RenderEntry) => !isFrame(entry) && !entry.pending && !entry.caught

const paramNames = new WeakMap<RouteMatch, string[]>()

function namesOf(match: RouteMatch): string[] {
  let names = paramNames.get(match)
  if (!names) {
    names = parsePagePath(match.path).flatMap((segment) =>
      segment.kind === "static"
        ? []
        : segment.kind === "mixed"
          ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
          : [segment.name],
    )
    paramNames.set(match, names)
  }
  return names
}

/** The keep-alive key of a page entry: its id and the params of its pattern, or its id and `meta.key`. */
export function keepAliveKey(entry: RenderEntry, route: ResolvedRoute): string {
  if (!isPage(entry)) return entry.id
  if (entry.key !== undefined) return `${entry.id}#${entry.key}`
  const match = route.matched.find((item) => item.name === entry.id)
  const names = match ? namesOf(match) : []
  return names.length ? `${entry.id}:${JSON.stringify(names.map((name) => route.params[name] ?? null))}` : entry.id
}

/** Something that holds kept units: a `RenderEntry` (its outlet) or a `RenderTree` (its top level). */
export type Holder = { kept?: KeptUnit[] }

/**
 * Sets `keepalive` on the page entries of `tree` when `route` keeps its pages, and removes it from the others. While keep-alive is
 * `active` in the app, every place that renders a page level (the tree's top or an entry's outlet) gets `kept`, empty when it holds
 * no unit, so an adapter renders it in the same wrapper whether units come and go.
 */
export function markKeepAlive(
  tree: RenderTree,
  route: ResolvedRoute,
  option: KeepAliveOption | undefined,
  active = keepsAlive({}, option) || keepsAlive(route.meta, option),
): RenderTree {
  if (tree.error) return tree
  const keeps = keepsAlive(route.meta, option)
  const { components } = tree
  for (const entry of components) {
    if (keeps && isPage(entry)) entry.keepalive = keepAliveKey(entry, route)
    else delete entry.keepalive
  }
  if (active) {
    for (let index = 0; index < components.length; index++) {
      if (isFrame(components[index]!)) continue
      const holder: Holder = index === 0 ? tree : components[index - 1]!
      holder.kept ??= []
    }
  }
  return tree
}

/** What `createKeepAlive` reads from the base, which renders and marks trees without the kept units. */
export interface KeepAliveBase {
  keepAliveKey: typeof keepAliveKey
  markKeepAlive: typeof markKeepAlive
  isFrame: typeof isFrame
  keepsAlive: typeof keepsAlive
  keepAliveMax: typeof keepAliveMax
}

export const KEEP_ALIVE_BASE: KeepAliveBase = { keepAliveKey, markKeepAlive, isFrame, keepsAlive, keepAliveMax }
