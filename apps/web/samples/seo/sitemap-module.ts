import { addSitemapSource } from "@hamur/seo"
import { createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "blog" },
  setup() {
    addSitemapSource(createResolver(import.meta.url).resolve("./sitemap-module-source.ts"))
  },
})
