import { addTool, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "post-tools" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addTool({ src: resolve("./runtime/search-tool.ts") })
  },
})
