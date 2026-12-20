import { DEV_PARAMS_ID, fixedParamsURL } from "../app/fixed-params.ts"
import {
  distinctParams,
  fixedParamsOf,
  paramsOf,
  readEntries,
  type EntriesRoute,
  type Entry,
  type EntryParams,
} from "../build/entries.ts"
import type { FixedParams } from "../shared/fixed-params.ts"
import type { EntriesAsk } from "../shared/prerender.ts"

/** A page with `entries`, as the entry of the SSR process lists it; `above` is the nearest one over it that has `entries` too. */
export interface DevEntriesRoute extends EntriesRoute {
  name: string
  fixed?: true
  above?: string
}

/**
 * The param sets of the pages with `dynamicParams = false` in `hamur dev`, where no build has run their `entries`: each read
 * runs them, so what they list may change without a restart. `ask` gives the payload an entries request answers.
 */
export function createDevFixedParams(
  routes: readonly DevEntriesRoute[],
  baseURL: string,
  buildAssetsDir: string,
  ask: (entries: EntriesAsk) => Promise<unknown>,
) {
  const byName = new Map(routes.map((route) => [route.name, route]))
  const fixedPaths = new Map(
    routes.flatMap((route) =>
      route.fixed ? [[fixedParamsURL(baseURL, buildAssetsDir, DEV_PARAMS_ID, route.name), route.name] as const] : [],
    ),
  )

  async function setsOf(route: DevEntriesRoute): Promise<EntryParams[]> {
    const above = route.above === undefined ? undefined : byName.get(route.above)
    const inherited = new Set(above ? paramsOf(above.path).map((param) => param.name) : [])
    const own = paramsOf(route.path).filter((param) => !inherited.has(param.name))
    if (!above) return distinctParams(readEntries(await ask({ route: route.name }), route, own))
    const sets: Entry[] = []
    for (const parent of await setsOf(above))
      for (const entry of readEntries(await ask({ route: route.name, parent }), route, own))
        sets.push({ params: { ...parent, ...entry.params } })
    return distinctParams(sets)
  }

  async function source(name: string): Promise<FixedParams | undefined> {
    const route = byName.get(name)
    return route?.fixed ? fixedParamsOf(route.path, await setsOf(route)) : undefined
  }

  return {
    source,
    /** The name of the route whose params file `url` asks for, which the navigator reads before it opens the page. */
    asked: (url: string): string | undefined => fixedPaths.get(new URL(url).pathname),
  }
}
