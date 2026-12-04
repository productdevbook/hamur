import { defineHandler, withSpan } from "hamur/server"

export const work = defineHandler({
  route: "/api/work",
  method: "GET",
  async handler(_, { event }) {
    event.log.info("work started", { items: 3 })
    const total = await withSpan("sum items", () => [1, 2, 3].reduce((sum, item) => sum + item, 0), {
      event,
      attributes: { "app.items": 3 },
    })
    return { total }
  },
})
