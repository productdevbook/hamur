import { existsSync } from "node:fs"
import { defineModule, updateRuntimeConfig } from "hamur/kit"
import { createWarner, setupClient } from "./build/client.ts"
import { listedCollections, setupCollections } from "./build/collections.ts"
import { locateCollection } from "./locate.ts"
import { setupCss } from "./build/css.ts"
import { setupEndpoint } from "./build/endpoint.ts"
import { setupRuntime } from "./build/runtime.ts"
import { iconDefaults, iconDefaultsUnder, resolveOptions } from "./options.ts"
import type { IconifyJSON, IconOptions } from "./types.ts"

export default defineModule<IconOptions>({
  meta: { name: "icon", configKey: "icon", hooks: ["icon:collections"] },
  setup(input, hamur) {
    const { rootDir, preset } = hamur.options
    const options = resolveOptions(input, {
      rootDir,
      layerRoots: hamur.options.layers.map((layer) => layer.rootDir),
      preset,
      exists: existsSync,
      listed: listedCollections(rootDir),
      locate: (prefix, full) => locateCollection(rootDir, prefix, full),
    })
    const defaults = iconDefaultsUnder(iconDefaults(input), hamur.options.runtimeConfig.public?.icon)
    if (Object.keys(defaults).length) updateRuntimeConfig({ public: { icon: defaults } })
    const prefixes: string[] = []
    const collections: Record<string, IconifyJSON> = {}
    setupCollections(options, hamur, prefixes, collections)
    const warn = createWarner()
    setupClient(options, hamur, collections, warn)
    setupCss(options, hamur, collections, warn)
    setupRuntime(options, prefixes)
    setupEndpoint(options, hamur)
  },
})
