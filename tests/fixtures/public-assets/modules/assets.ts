import { addPublicAssets, createResolver, defineModule, emitFile, emitPublicAsset } from "hamur/kit"

export const URLS = "__publicAssetsUrls"

export default defineModule({
  meta: { name: "assets" },
  async setup(_options, hamur) {
    const { resolve } = createResolver(import.meta.url)
    addPublicAssets({ dir: resolve("./fonts"), baseURL: "/_fonts/", maxAge: 31536000 })
    emitPublicAsset("/_emitted/a.txt", "emitted")
    const url = await emitFile({ name: "data.json", source: '{"a":1}' })
    ;(globalThis as Record<string, unknown>)[URLS] = url
    hamur.hooks.hook("prerender:done", () => emitPublicAsset("/_emitted/done.txt", url))
  },
})
