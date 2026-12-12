import type { ResolvedConfig, SourcemapMode } from "../config/types.ts"
import { getPreset, resolveServerSourcemap } from "../presets/index.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

export interface ResolvedSourcemap {
  client: SourcemapMode
  server: SourcemapMode
  /** True keeps the sources in the server maps; false writes every `sourcesContent` entry as `null`. */
  serverSources: boolean
}

type SourcemapOptions = Pick<ResolvedConfig, "dev" | "preset" | "build" | "vercel">

interface Request extends ResolvedSourcemap {
  /** What the app wrote that asks for the server's maps, when the preset cannot deploy them and `server` was turned off. */
  refused?: { setting: string; value: string }
}

/** The mode of the client bundle's maps; it needs no preset. */
export function clientSourcemap(options: Pick<ResolvedConfig, "dev" | "build">): SourcemapMode {
  if (options.dev) return "linked"
  const value = options.build.sourcemap
  return typeof value === "string" ? value : (value.client ?? "none")
}

function request(options: SourcemapOptions): Request {
  if (options.dev) return { client: "linked", server: "linked", serverSources: true }
  const value = options.build.sourcemap
  const preset = getPreset(options.preset)
  const { default: defaultMode, ships } = resolveServerSourcemap(preset, options as ResolvedConfig)
  let wanted: ResolvedSourcemap
  if (typeof value === "string")
    wanted =
      value === "none"
        ? { client: "none", server: "none", serverSources: false }
        : { client: value, server: "linked", serverSources: true }
  else {
    const serverSources = value.serverSources === true
    wanted = {
      client: value.client ?? "none",
      server: value.server ?? (serverSources ? "linked" : defaultMode),
      serverSources: value.server === "none" ? false : serverSources,
    }
  }
  // A static preset drops the server after the prerender, which reads its maps, so nothing it writes is deployed
  if (wanted.server === "none" || ships || preset.runtime === "static") return wanted
  const refused =
    typeof value === "string"
      ? { setting: "build.sourcemap", value: JSON.stringify(value) }
      : value.server !== undefined
        ? { setting: "build.sourcemap.server", value: JSON.stringify(value.server) }
        : { setting: "build.sourcemap.serverSources", value: "true" }
  return { ...wanted, server: "none", serverSources: false, refused }
}

/** The maps of the client bundle, of the server bundle, and whether the server's carry their sources: the one place `build.sourcemap`, the preset and `dev` meet. */
export function resolveSourcemap(options: SourcemapOptions): ResolvedSourcemap {
  const { server, serverSources } = request(options)
  return { client: clientSourcemap(options), server, serverSources }
}

/** `HAMUR_W2124` when the app asked for server maps on a preset that deploys none, else `undefined`. */
export function sourcemapWarning(
  options: SourcemapOptions,
  deployer = `the ${options.preset} preset`,
): string | undefined {
  const { refused } = request(options)
  if (!refused) return undefined
  return diagnostic(
    "HAMUR_W2124",
    `${refused.setting} is ${refused.value}, but ${deployer} deploys no server source maps; none are written`,
  )
}
