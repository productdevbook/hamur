import { defineHandler } from "hamur/server"
import { search } from "../utils/schema.ts"

export const queryApiSearch = defineHandler({
  route: "/api/search",
  method: "QUERY",
  meta: { summary: "Search users" },
  input: search,
  handler(body, { event }) {
    return { method: event.method, term: body.term }
  },
})
