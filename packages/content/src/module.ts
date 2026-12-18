import { addAppPlugin, createResolver, defineModule } from "hamur/kit"
import { setupDev } from "./build/dev.ts"
import { setupIndex } from "./build/index.ts"
import { setupLive } from "./build/live.ts"
import { setupPrerender } from "./build/prerender.ts"
import { setupQuery } from "./build/query.ts"
import { setupRaw } from "./build/raw.ts"
import { setupSearch } from "./build/search.ts"
import { setupTypes } from "./build/types.ts"
import { setupConfig } from "./config.ts"
import { setupDb } from "./build/db.ts"
import type { ContentOptions } from "./types.ts"

export default defineModule<ContentOptions>({
  meta: {
    name: "content",
    hooks: ["content:file:beforeParse", "content:file:afterParse"],
    compatibility: { frameworks: ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"] },
  },
  async setup(options, hamur) {
    const config = await setupConfig(hamur.options.rootDir)
    setupDb(config, hamur)
    const index = setupIndex(hamur, config, options)
    setupQuery(options, config, index.read, hamur)
    setupPrerender(options, config, index.read, hamur)
    setupRaw(options, config, index, hamur)
    const search = setupSearch(options, config, index.read, hamur)
    setupDev(hamur, config, index, search)
    setupLive(config, hamur)
    setupTypes(config, hamur)
    const r = createResolver(import.meta.url)
    addAppPlugin({
      src: r.resolve("./runtime/prose-plugin.ts"),
      mode: "all",
      islands: { files: [r.resolve("./adapters/prose.ts")] },
    })
  },
})
