import { addDevtoolsApp, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "grid" },
  setup() {
    const resolver = createResolver(import.meta.url)
    addDevtoolsApp({ name: "grid", title: "Show the 8 px grid", icon: "#", entry: resolver.resolve("./grid-app.ts") })
  },
})
