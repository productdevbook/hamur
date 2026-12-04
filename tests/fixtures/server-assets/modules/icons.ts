import { addServerAssets, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "icons" },
  setup() {
    addServerAssets({ name: "icons", dir: createResolver(import.meta.url).resolve("./icons") })
  },
})
