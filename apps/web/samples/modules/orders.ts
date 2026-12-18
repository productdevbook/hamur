import { addAppEvents, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "orders" },
  setup() {
    addAppEvents(createResolver(import.meta.url).resolve("./runtime/orders-events.ts"))
  },
})
