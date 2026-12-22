import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { expandOptional, parsePattern } from "../router/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath } from "./asset-name.ts"

/** What a static host serves as `<segment>.json` once it decoded the URL; any other first segment stays in the client entry. */
// `__proto__` would be the prototype of the route manifest table in `#hamur/manifest`, an object literal.
const servable = (text: string) =>
  !text.startsWith(".") && !/[\\/\0]/.test(text) && !/^[a-zA-Z]:/.test(text) && text !== "__proto__"

/** The route manifest a pattern belongs to, its first segment's static text; `undefined` (the client entry) for the root and a first segment that is not static text. */
export function patternSegment(pattern: string, caseSensitive = true): string | undefined {
  const [first] = parsePattern(pattern)
  if (first?.kind !== "static" || !servable(first.text)) return undefined
  return caseSensitive ? first.text : first.text.toLowerCase()
}

/** `app.routeDiscovery: "lazy"` in a build that ships scripts; `hamur dev` keeps every record in the client. */
export function discoversLazily({ options }: HamurContext): boolean {
  return options.app.routeDiscovery === "lazy" && !options.dev && options.app.scripts
}

export interface RoutePartition {
  /** The client entry's records: the root and every record whose path or alias has no route manifest. */
  entry: RouteRecord[]
  /** The records of each route manifest file, by segment, the segments sorted. */
  segments: Map<string, RouteRecord[]>
}

/** The route tree split into the client entry and one route manifest per static first segment, each record with the parents that lead to it; a slot travels with its page, a pathless record goes where its children go. */
export function partitionRoutes(routes: RouteRecord[], caseSensitive = true): RoutePartition {
  const below = new Map<RouteRecord, Set<string | undefined>>()
  const visit = (route: RouteRecord): Set<string | undefined> => {
    const keys = new Set(
      route.pathless
        ? []
        : [route.path, ...(route.aliases ?? [])]
            .flatMap(expandOptional)
            .map((pattern) => patternSegment(pattern, caseSensitive)),
    )
    for (const child of route.children) for (const key of visit(child)) keys.add(key)
    below.set(route, keys)
    return keys
  }
  const all = new Set<string | undefined>()
  for (const route of routes) for (const key of visit(route)) all.add(key)
  const prune = (list: RouteRecord[], key: string | undefined): RouteRecord[] =>
    list.flatMap((route) => (below.get(route)!.has(key) ? [{ ...route, children: prune(route.children, key) }] : []))
  const keys = [...all].filter((key): key is string => key !== undefined).sort()
  return { entry: prune(routes, undefined), segments: new Map(keys.map((key) => [key, prune(routes, key)])) }
}

/** Writes `<buildAssetsDir>manifest/<build id>/<segment>.json` below the public output, the build id of the manifest the server bundle holds. */
export async function writeRouteManifest(hamur: HamurContext): Promise<void> {
  const files = hamur.manifest?.routeManifest
  if (!files) return
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))
  const dir = join(hamur.options.outputDir, "public", assetsPath(hamur), "manifest", buildId)
  await mkdir(dir, { recursive: true })
  await Promise.all(
    Object.entries(files).map(([segment, records]) => Bun.write(join(dir, `${segment}.json`), JSON.stringify(records))),
  )
}
