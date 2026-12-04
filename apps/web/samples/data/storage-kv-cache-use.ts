import { defineCachedFunction, defineHandler, useStorage } from "hamur/server"

const price = defineCachedFunction(async (sku: string) => ({ sku, cents: 1999 }), { maxAge: 60, base: "cache" })

export const prices = defineHandler({
  route: "/api/prices/:sku",
  method: "GET",
  async handler({ sku }: { sku: string }) {
    const kv = useStorage("kv")
    await kv.setItem(`seen:${sku}`, true, { ttl: 3600 })
    return price(sku)
  },
})
