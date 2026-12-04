import { cp, rm } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { checkPlatformServed, rateLimitInMemory } from "./access-rules.ts"

/** `.stormkit/`: `public/` (the public files under `app.baseURL`) and `server/` (the server bundle, whose `index.mjs` exports `handler`). */
export async function finalizeStormkit(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "stormkit")
  await rateLimitInMemory(hamur, "stormkit")
  const { rootDir, outputDir } = hamur.options
  const dir = join(rootDir, ".stormkit")
  await rm(dir, { recursive: true, force: true })
  const base = hamur.options.app.baseURL.replace(/^\/+|\/+$/g, "")
  await cp(join(outputDir, "public"), join(dir, "public", ...base.split("/").filter(Boolean)), { recursive: true })
  await cp(join(outputDir, "server"), join(dir, "server"), {
    recursive: true,
    filter: (source) => !source.endsWith(".map"),
  })
}
