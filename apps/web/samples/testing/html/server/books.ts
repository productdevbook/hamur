import { defineHandler, std } from "hamur/server"

const byId = std.object({ id: std.string() })

export const getBook = defineHandler({
  method: "GET",
  input: byId,
  handler: ({ id }) => ({ title: `Book ${id}` }),
})

export const getStock = defineHandler({
  method: "GET",
  input: byId,
  handler: ({ id }) => ({ left: id.length }),
})
