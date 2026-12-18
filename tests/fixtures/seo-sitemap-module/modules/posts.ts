import { addSitemapSource } from "@hamur/seo"
import { createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "posts" },
  setup() {
    addSitemapSource(createResolver(import.meta.url).resolve("./posts-source.ts"))
  },
})
