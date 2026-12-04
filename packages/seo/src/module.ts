import { addServer, createResolver, defineModule } from "hamur/kit"
import { setupLinkChecker } from "./build/links.ts"
import { readLlms, setupLlms } from "./build/llms.ts"
import { setupRobots } from "./build/robots.ts"
import { setupSchemaOrg } from "./build/schema.ts"
import { setupSitemap } from "./build/sitemap.ts"
import { resolveSitemap } from "./sitemap/options.ts"
import type { SeoConfig } from "./types.ts"

export default defineModule<SeoConfig>({
  meta: { name: "seo", configKey: "seo" },
  setup(input, hamur) {
    const sitemap = resolveSitemap(input.sitemap)
    setupRobots(input.robots, hamur, sitemap !== undefined)
    const llms = readLlms(input.llms, hamur)
    setupSitemap(sitemap, hamur, llms !== undefined)
    setupSchemaOrg(input.schemaOrg, hamur)
    setupLinkChecker(input.linkChecker, hamur)
    setupLlms(llms, hamur)
    addServer(createResolver(import.meta.url).resolve("./server/door.ts"))
  },
})
