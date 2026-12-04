import { getQuery, defineHandler } from "hamur/server"

export const getApiSearch = defineHandler({
  route: "/api/search",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { query: String(getQuery(event).q ?? ""), results: ["a", "b"] as string[] }
  },
})
