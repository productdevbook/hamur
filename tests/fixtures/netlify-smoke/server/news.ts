import { defineHandler } from "hamur/server"

export const loadNews = defineHandler({
  method: "GET",
  handler() {
    return { headline: "isr page" }
  },
})
