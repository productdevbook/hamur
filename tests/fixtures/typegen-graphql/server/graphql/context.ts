import { defineGraphQLContext } from "hamur/server"

export default defineGraphQLContext(async (event) => ({
  user: event.request.headers.get("authorization") ? { id: "u1", name: "Ada" } : null,
}))
