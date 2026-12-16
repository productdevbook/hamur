import devtools from "@hamur/devtools"
import image from "@hamur/image"
import seo from "@hamur/seo"
import { defineModule, getModuleVersion, hasModule, installModule } from "hamur/kit"

export default defineModule({
  meta: { name: "shop", version: "1.2.0", compatibility: { frameworks: ["react", "vue"], hamur: ">=0.0.1" } },
  use: [image({ format: ["webp"] })],
  async setup(_options, hamur) {
    if (hasModule("@hamur/seo")) hamur.options.runtimeConfig.public.seoVersion = getModuleVersion("@hamur/seo") ?? ""
    else await installModule(seo({ sitemap: { exclude: ["/legal/**"] } }))
    if (hamur.options.dev) await installModule(devtools())
  },
})
