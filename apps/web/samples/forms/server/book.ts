import { notFound, redirect } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const books = new Map([
  ["dune", { title: "Dune" }],
  ["emma", { title: "Emma" }],
])
const moved = new Map([["emma-1815", "emma"]])

export const getBook = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  handler({ id }) {
    const to = moved.get(id)
    if (to) throw redirect(`/books/${to}`, 301)
    return books.get(id) ?? notFound("No such book")
  },
})

export const listReviews = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  async handler({ id }) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    return id === "dune" ? ["A desert classic"] : []
  },
})
