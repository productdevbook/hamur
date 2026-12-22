import { runtimeName } from "../presets/index.ts"
import { declaresKvNamespace } from "../presets/wrangler-config.ts"
import type { HamurContext } from "./context.ts"

const FS_DATA_PRESETS = ["bun", "node", "static"]

export const fsData = (preset: string) => FS_DATA_PRESETS.includes(preset) || runtimeName(preset) === "static"

/** The driver of the `session` mount's default on the build's preset, or `undefined` where the preset has none. */
export function sessionDefaultDriver(hamur: HamurContext): "fs" | "cloudflare-kv" | undefined {
  const { dev, preset } = hamur.options
  if (dev || fsData(preset)) return "fs"
  return runtimeName(preset) === "cloudflare" && declaresKvNamespace(hamur, "SESSION") ? "cloudflare-kv" : undefined
}
