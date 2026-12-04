import { defineHandler } from "hamur/server"

export const forecast = defineHandler({
  method: "GET",
  prerender: { inputs: () => ["oslo"] },
  handler: (city: string) => ({ city, degrees: city.length * 3, at: new Date(0) }),
})

export const fragile = defineHandler({
  method: "GET",
  prerender: { inputs: () => ["ok", "bad"] },
  handler: (name: string) => {
    if (name === "bad") throw new Error("no answer for bad")
    return `fine ${name}`
  },
})

export const pinned = defineHandler({
  method: "GET",
  prerender: true,
  cache: { maxAge: 60 },
  handler: (n: number) => n * 2,
})
