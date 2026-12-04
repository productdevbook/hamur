import { existsSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { defineModule } from "hamur/kit"
import { fontsDirOf } from "./build/cache.ts"
import { setupData } from "./build/data.ts"
import { setupGlobal } from "./build/global.ts"
import { createPreloadNames, setupPreload } from "./build/preload.ts"
import { publicUrlsKept } from "./build/public-url.ts"
import { setupScan } from "./build/scan.ts"
import { resolveOptions } from "./options.ts"
import type { FontsOptions } from "./types.ts"

export default defineModule<FontsOptions>({
  meta: { name: "fonts", configKey: "fonts", hooks: ["fonts:providers", "fonts:resolved"] },
  async setup(input, hamur) {
    const options = await resolveOptions(input, {
      rootDir: hamur.options.rootDir,
      exists: existsSync,
      load: async (file) => (await import(pathToFileURL(file).href)).default,
    })
    if (!options.enabled) return
    // A Bun.build started from inside a running build's transform never returns, so the probe runs here.
    await publicUrlsKept()
    const preload = createPreloadNames()
    setupScan(options, hamur, preload, setupData(hamur, fontsDirOf(options.cache, hamur)))
    setupPreload(options, hamur, preload)
    setupGlobal(options)
  },
})
