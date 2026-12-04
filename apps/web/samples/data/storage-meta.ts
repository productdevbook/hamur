import { createError, defineHandler, useStorage } from "hamur/server"

export const hit = defineHandler({
  route: "/api/hit",
  method: "POST",
  async handler() {
    const limits = useStorage("limits")
    const count = await limits.increment("hits", 1, { ttl: 60 })
    if (count > 100) throw createError({ status: 429, message: "Too many hits" })
    await limits.setMeta("hits", { lastHit: new Date().toISOString() })
    const items = await limits.getItems(["hits", "missing"])
    return { count, meta: await limits.getMeta("hits"), values: items.map((item) => item.value) }
  },
})
