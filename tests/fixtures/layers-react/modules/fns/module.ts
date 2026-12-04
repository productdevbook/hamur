import { addServer, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "fns" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addServer(resolve("./runtime/server.ts"), { root: resolve("./runtime") })
  },
})
