import { createResolver, defineModule, hasModule } from "hamur/kit"

export default defineModule({
  meta: { name: "shop" },
  async setup() {
    if (!hasModule("@hamur/notifications")) return
    const { addNotification } = await import("@hamur/notifications")
    addNotification("shop:order-paid", createResolver(import.meta.url).resolve("./order-paid.ts"))
  },
})
