import { defineHandler } from "hamur/server"

export const prices = defineHandler({
  route: "/prices",
  method: "GET",
  cache: { maxAge: 60, maxResolveTime: 10 },
  async handler() {
    const response = await fetch("https://example.com/prices.json")
    return (await response.json()) as Record<string, number>
  },
})
