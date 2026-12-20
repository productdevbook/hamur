import { DEV_PARAMS_ID, fixedParamsURL } from "../app/fixed-params.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { FixedParams } from "../shared/fixed-params.ts"
import type { EntriesAsk } from "../shared/prerender.ts"

/** A page with `entries`, as the entry of the SSR process lists it; `above` is the nearest one over it that has `entries` too. */
export interface DevEntriesRoute {
  name: string
  names: string[]
  file: string
  fixed?: true
  above?: string
}

type ParamSet = NonNullable<EntriesAsk["parent"]>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const describe = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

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

  async function entriesOf(route: DevEntriesRoute, parent?: ParamSet): Promise<ParamSet[]> {
    const { entries, threw } = (await ask({ route: route.name, ...(parent ? { parent } : {}) })) as {
      entries?: unknown
      threw?: string
    }
    if (threw !== undefined)
      throw new DiagnosticError("HAMUR_E1397", diagnostic("HAMUR_E1397", { route: route.file, threw }))
    const refuse = (got: string) =>
      new DiagnosticError("HAMUR_E1398", diagnostic("HAMUR_E1398", { route: route.file, got }))
    if (!Array.isArray(entries)) throw refuse(describe(entries))
    return entries.map((entry: unknown) => {
      if (!isObject(entry)) throw refuse(`${describe(entry)} in the array`)
      return (isObject(entry.params) ? entry.params : entry) as ParamSet
    })
  }

  async function setsOf(route: DevEntriesRoute): Promise<ParamSet[]> {
    const above = route.above === undefined ? undefined : byName.get(route.above)
    if (!above) return entriesOf(route)
    const parents = new Map(
      (await setsOf(above)).map((set) => {
        const params = Object.fromEntries(above.names.map((name) => [name, set[name]]))
        return [JSON.stringify(params), params] as const
      }),
    )
    const sets = await Promise.all(
      [...parents.values()].map(async (parent) =>
        (await entriesOf(route, parent)).map((params) => ({ ...parent, ...params })),
      ),
    )
    return sets.flat()
  }

  async function source(name: string): Promise<FixedParams | undefined> {
    const route = byName.get(name)
    if (!route?.fixed) return undefined
    const { names } = route
    return { names, sets: (await setsOf(route)).map((set) => names.map((param) => set[param] ?? null)) }
  }

  return {
    source,
    /** The name of the route whose params file `url` asks for, which the navigator reads before it opens the page. */
    asked: (url: string): string | undefined => fixedPaths.get(new URL(url).pathname),
  }
}
