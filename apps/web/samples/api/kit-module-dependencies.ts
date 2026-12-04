import devtools from "@hamur/devtools"
import image from "@hamur/image"
import { defineModule, getModuleVersion, hasModule, installModule } from "hamur/kit"

export default defineModule({
  meta: { name: "shop", version: "1.2.0", compatibility: { frameworks: ["react", "vue"], hamur: ">=0.0.1" } },
  moduleDependencies: {
    "@hamur/image": { module: image, version: "^0.1.0", defaults: { format: ["webp"] } },
    "@hamur/seo": { optional: true, overrides: { sitemap: true } },
  },
  async setup(_options, hamur) {
    if (hasModule("@hamur/seo")) hamur.options.runtimeConfig.public.seoVersion = getModuleVersion("@hamur/seo") ?? ""
    if (hamur.options.dev) await installModule(devtools)
  },
})
