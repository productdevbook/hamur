import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { belowBase } from "./output.ts"

/** The executable's file name below `.output/`: `bunCompile.name`, with `.exe` added for a Windows target, the machine's own when none is set. */
export function executableName({ name = "app", target }: HamurContext["options"]["bunCompile"]): string {
  const windows = target === undefined ? process.platform === "win32" : target.startsWith("bun-windows-")
  return windows && !name.endsWith(".exe") ? `${name}.exe` : name
}

const CLOUDFLARE_PRESETS = new Set(["cloudflare", "cloudflare-pages", "cloudflare-pages-static", "cloudflare-static"])

/** The folder in which a finished build has the files of `app.baseURL`. */
export const builtPublicDir = (
  preset: string,
  { app, outputDir }: Pick<ResolvedConfig, "app" | "outputDir">,
): string =>
  CLOUDFLARE_PRESETS.has(preset) ? belowBase(join(outputDir, "public"), app.baseURL) : join(outputDir, "public")
