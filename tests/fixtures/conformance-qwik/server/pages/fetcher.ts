import { defineHandler } from "hamur/server"

let likes = 0

export const loadFetcher = defineHandler({
  method: "GET",
  handler() {
    return { likes }
  },
})

export const likeFetcher = defineHandler({
  async handler(input: { wait?: string }) {
    await new Promise((resolve) => setTimeout(resolve, Number(input.wait ?? 0)))
    likes++
    return { likes }
  },
})
