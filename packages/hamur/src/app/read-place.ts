import type { ResolvedRoute } from "../adapter/types.ts"
import type { TableMatch } from "./routes.ts"

/** Where the reads of the page of `match` take their input from, `params` and `search` being those of that page. */
export function readPlace(
  { chain, path, readParams = {} }: Pick<TableMatch, "chain" | "path" | "readParams">,
  { params, search }: Pick<ResolvedRoute, "params" | "search">,
): Pick<ResolvedRoute, "params" | "search"> {
  const given = Object.entries(readParams)
    .filter(([at]) => at === "/" || `${path}/`.startsWith(`${at}/`))
    .sort(([a], [b]) => a.length - b.length)
    .map(([, values]) => values)
  return { params: Object.assign({}, chain.at(-1)?.readParams, ...given, params), search }
}
