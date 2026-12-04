import { defineHandler } from "hamur/server"

export const getApiUsersId = defineHandler({
  route: "/api/users/:id",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { id: event.params.id, method: event.method, user: event.context.user ?? null }
  },
})
