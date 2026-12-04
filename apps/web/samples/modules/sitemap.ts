import { addServer, createResolver, defineModule, updateRuntimeConfig, useLogger } from "hamur/kit"

export default defineModule<{ hostname: string }>({
  meta: { name: "sitemap", configKey: "sitemap" },
  defaults: { hostname: "" },
  setup(options) {
    const resolver = createResolver(import.meta.url)
    addServer(resolver.resolve("./runtime/server.ts"))
    updateRuntimeConfig({ public: { sitemapHostname: options.hostname } })
    useLogger("sitemap").info(`serving /sitemap.xml for ${options.hostname}`)
  },
})
