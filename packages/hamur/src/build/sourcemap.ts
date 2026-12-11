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
  /** True when the preset cannot deploy the maps the app asked for, so `server` was turned off. */
  refused: boolean
}

function request(options: SourcemapOptions): Request {
  if (options.dev) return { client: "linked", server: "linked", serverSources: true, refused: false }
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
  const refused = wanted.server !== "none" && !ships && preset.runtime !== "static"
  return refused ? { ...wanted, server: "none", serverSources: false, refused } : { ...wanted, refused }
}

/** The maps of the client bundle, of the server bundle, and whether the server's carry their sources: the one place `build.sourcemap`, the preset and `dev` meet. */
export function resolveSourcemap(options: SourcemapOptions): ResolvedSourcemap {
  const { client, server, serverSources } = request(options)
  return { client, server, serverSources }
}

/** `HAMUR_W2124` when the app asked for server maps on a preset that deploys none, else `undefined`. */
export function sourcemapWarning(options: SourcemapOptions): string | undefined {
  if (!request(options).refused) return undefined
  return diagnostic(
    "HAMUR_W2124",
    `build.sourcemap.server is "linked", but the ${options.preset} preset deploys no server source maps; none are written`,
  )
}
