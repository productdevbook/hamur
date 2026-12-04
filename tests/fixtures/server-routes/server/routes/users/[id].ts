import { defineHandler } from "hamur/server"

export const usersId = defineHandler({
  route: "/users/:id",
  method: "*",
  raw: true,
  handler(_, { event }) {
    return { route: "users", id: event.params.id }
  },
})
