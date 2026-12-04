import { cacheLife, defineHandler } from "hamur/server"

declare const market: { price(): Promise<{ value: number; halted: boolean }> }

export const quote = defineHandler({
  route: "/api/quote",
  method: "GET",
  cache: { maxAge: 3600 },
  async handler(_input: undefined, { event }) {
    const price = await market.price()
    cacheLife(event, price.halted ? "seconds" : "hours")
    return price
  },
})
