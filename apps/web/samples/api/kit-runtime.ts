import { addAppPlugin, addRouteMiddleware, addServer, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "runtime" },
  setup() {
    const { resolve } = createResolver(import.meta.url)
    addServer(resolve("./runtime/server.ts"))
    addAppPlugin({ src: resolve("./runtime/app-plugin.ts"), mode: "client" })
    addRouteMiddleware({ path: resolve("./runtime/track.ts"), global: true })
  },
})
