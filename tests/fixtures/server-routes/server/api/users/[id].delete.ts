import { defineHandler } from "hamur/server"

export const deleteApiUsersId = defineHandler({
  route: "/api/users/:id",
  method: "DELETE",
  raw: true,
  handler(_, { event }) {
    event.response.status = 202
    return { deleted: event.params.id }
  },
})
