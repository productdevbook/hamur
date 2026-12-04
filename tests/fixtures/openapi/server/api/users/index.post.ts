import { defineHandler } from "hamur/server"
import { newUser, user } from "../../utils/schema.ts"

export const postApiUsers = defineHandler({
  route: "/api/users",
  method: "POST",
  meta: { summary: "Create a user" },
  input: newUser,
  output: user,
  handler(body) {
    return { id: 1, name: body.name }
  },
})
