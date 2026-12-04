import { addLayout, addPage, createResolver, defineModule, extendPages } from "hamur/kit"

export default defineModule({
  meta: { name: "docs-pages" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addPage({ name: "docs", path: "/docs", file: resolve("./runtime/docs.tsx") })
    addLayout({ name: "docs", file: resolve("./runtime/layout.tsx") })
    extendPages((routes) => {
      routes.sort((a, b) => a.path.localeCompare(b.path))
    })
  },
})
