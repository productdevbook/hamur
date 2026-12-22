import { defineHandler } from "hamur/server"

let count = 0
const runs: Record<string, number> = {}

export const getApiCount = defineHandler({
  route: "/api/count",
  method: "GET",
  raw: true,
  handler() {
    count += 1
    return { count }
  },
})

export const getApiItem = defineHandler({
  route: "/api/items/:id",
  method: "GET",
  handler(input: { id: string }) {
    runs[input.id] = (runs[input.id] ?? 0) + 1
    return { id: input.id, runs: runs[input.id] }
  },
})

export const getApiReveal = defineHandler({
  route: "/api/reveal",
  method: "GET",
  raw: true,
  handler() {
    return { text: "from the server" }
  },
})

export const loadSide = defineHandler({
  method: "GET",
  handler() {
    return { aside: "Beside the page" }
  },
})

export const loadHome = defineHandler({
  method: "GET",
  handler() {
    return { greeting: "Hello from the loader" }
  },
})
