import { notFound, type Load } from "hamur/app"
import { listBooks } from "#server"

export const load = (async ({ params }) => {
  const books = await listBooks()
  const book = books.find(({ id }) => id === params.id)
  if (!book) notFound("No such book")
  return { book }
}) satisfies Load
