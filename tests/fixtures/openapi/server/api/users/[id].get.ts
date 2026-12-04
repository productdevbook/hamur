import { defineHandler } from "hamur/server"
import { user, userId } from "../../utils/schema.ts"

export const getApiUsersId = defineHandler({
  route: "/api/users/:id",
  method: "GET",
  meta: { summary: "Read a user" },
  input: userId,
  output: user,
  handler(params) {
    return { id: params.id, name: `User ${params.id}` }
  },
})
