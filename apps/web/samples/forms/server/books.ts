import { defineHandler } from "hamur/server"

const books = [
  { id: "dune", title: "Dune" },
  { id: "emma", title: "Emma" },
]

export const listBooks = defineHandler({
  method: "GET",
  handler: () => books,
})
