import { addAppEvents, createResolver, defineModule, type HamurContext } from "hamur/kit"
import { requireModules } from "./build/modules.ts"
import { checkSearchCollections, setupSearch } from "./build/search.ts"
import { setupMedia } from "./build/media.ts"
import { setupMigrations } from "./build/migrations.ts"
import { setupEntries } from "./build/entries.ts"
import { setupBlocks } from "./build/blocks.ts"
import { setupDoor } from "./build/door.ts"
import { isSeparate, setupAdmin } from "./build/admin.ts"
import { setupOpenAPI } from "./build/openapi.ts"
import { setupTagIndex } from "./build/tag-index.ts"
import { setupPublish } from "./build/publish.ts"
import { checkAppSql } from "./build/sql.ts"
import { setupSiteDatabases } from "./build/site-databases.ts"
import { setupTenancy } from "./build/tenancy.ts"
import { setupOutputs } from "./build/outputs.ts"
import { setupTypes } from "./build/types.ts"
import { resolveOptions } from "./options.ts"
import type { CmsOptions, ResolvedCmsOptions } from "./types.ts"

/** The options each context's setup resolved, for `runCmsCommand`. */
export const resolvedOptions = new WeakMap<HamurContext, ResolvedCmsOptions>()

export default defineModule<CmsOptions>({
  meta: { name: "cms", hooks: ["cms:extensions"] },
  async setup(input, hamur) {
    const options = resolveOptions(input)
    requireModules()
    setupMigrations(options, hamur)
    setupSiteDatabases(options, hamur)
    const entries = setupEntries(options, hamur)
    setupBlocks()
    setupTagIndex(hamur)
    setupTenancy(options, hamur)
    setupDoor(
      hamur,
      entries,
      {
        ...(options.tenancy === false ? { previewHook: true } : { handoff: `${options.admin.path}/handoff` }),
        separate: isSeparate(options, hamur),
      },
      setupAdmin(options, hamur),
    )
    await setupPublish(options, hamur)
    setupOpenAPI(hamur)
    setupSearch(options, hamur)
    addAppEvents(createResolver(import.meta.url).resolve("./events.ts"))
    await setupOutputs(hamur)
    await setupMedia(hamur)
    setupTypes(options, hamur)
    hamur.hooks.hook("modules:done", () => checkSearchCollections(hamur.options.rootDir, options.search.collections))
    hamur.hooks.hook("modules:done", () => checkAppSql(hamur))
    resolvedOptions.set(hamur, options)
  },
})
