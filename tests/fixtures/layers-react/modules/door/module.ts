import { addPage, addServer, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "door" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addServer(resolve("./runtime/server.ts"), { root: resolve("./runtime") })
    addPage({ path: "/module-door", file: resolve("./runtime/page.jsx"), name: "module-door", children: [] })
  },
})
