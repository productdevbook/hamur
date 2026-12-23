import { defineHandler, std } from "hamur/server"

const titles = ["Dune", "Emma", "Ulysses"]

export const searchBooks = defineHandler({
  method: "GET",
  input: std.object({ q: std.optional(std.string()) }),
  handler({ q = "" }) {
    return titles.filter((title) => title.toLowerCase().includes(q.toLowerCase()))
  },
})
