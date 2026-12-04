import { addAdapter, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "hamur-lit" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addAdapter({ name: "lit", from: resolve("./adapter.ts") })
  },
})
