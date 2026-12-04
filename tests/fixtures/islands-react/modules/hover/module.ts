import { addIslandDirective, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "hover" },
  setup() {
    addIslandDirective({ name: "hover", entry: createResolver(import.meta.url).resolve("./runtime/hover.ts") })
  },
})
