import { existsSync } from "node:fs"
import { defineModule, hasModule } from "hamur/kit"
import { checkBlobStores } from "./build/blob-store.ts"
import { resolveProvider, setupEndpoint } from "./build/endpoint.ts"
import { setupPlatform } from "./build/platform.ts"
import { setupRuntime } from "./build/runtime.ts"
import { setupTypes } from "./build/types.ts"
import { setupVariants } from "./build/variants.ts"
import { resolveOptions } from "./options.ts"
import type { ImageBuildOptions, ImageOptions } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6002 } from "./diagnostics/HAMUR_E6002.ts"

export default defineModule<ImageOptions>({
  meta: { name: "image" },
  async setup(input, hamur) {
    const resolved = resolveOptions(input, {
      rootDir: hamur.options.rootDir,
      publicDirs: [hamur.options.publicDir, ...hamur.options.layers.map((layer) => layer.publicDir)],
      exists: existsSync,
    })
    const options: ImageBuildOptions = { ...resolved, provider: resolveProvider(resolved.provider, hamur) }
    if (options.sources.blob && !hasModule("@hamur/blob")) throw new DiagnosticError(HAMUR_E6002, {})
    hamur.hooks.hook("modules:done", () => checkBlobStores(options.sources.blob?.prefix, hamur))
    setupRuntime(options, hamur)
    setupEndpoint(options, hamur)
    setupVariants(options, hamur)
    await setupPlatform(options, hamur)
    setupTypes(options)
  },
})
