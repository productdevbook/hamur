import { chainData as runChain, chainHeads as headsOf, type ChainDataOptions } from "../client-loader.ts"
import { fetchDependency } from "../fetch-dependency.ts"
import { $fetch } from "../fetch.ts"

export { redirectHold, statusNote } from "../client-loader.ts"
export { settledDeps } from "../loader.ts"

type Context = Omit<ChainDataOptions["context"], "fetch">

/** `chainData` of the client loader with the browser's `$fetch`. */
export const chainData = (
  options: Omit<ChainDataOptions, "context" | "fetchDependency"> & { context: Context },
): ReturnType<typeof runChain> =>
  runChain({ ...options, context: { ...options.context, fetch: $fetch }, fetchDependency })

/** `chainHeads` of the client loader with the browser's `$fetch`. */
export const chainHeads = (
  chain: Parameters<typeof headsOf>[0],
  data: Parameters<typeof headsOf>[1],
  context: Context,
): ReturnType<typeof headsOf> => headsOf(chain, data, { ...context, fetch: $fetch })
