import { useData, useHead, read } from "@hamur/adapter-html"
import { $graphql, createError } from "hamur/app"
import { Books } from "#hamur/graphql-operations"
import { escapeHtml } from "../../shared/html.ts"

async function listBooks() {
  const { data, errors } = await $graphql(Books, { first: 20 })
  if (errors) throw createError({ status: 502, message: errors[0]!.message })
  return data?.books ?? []
}

export const reads = { books: read(listBooks) }

export default function BooksPage(): string {
  const { books } = useData(reads)
  useHead({ title: "Books" })
  return `<main>
  <h1>{{name}}</h1>
  <p>The schema is in <code>server/graphql/schema.graphql</code>; the endpoint answers at <code>/api/graphql</code>.</p>
  <ul>${books.map((book) => "<li>" + escapeHtml(book.title) + " by " + escapeHtml(book.author) + "</li>").join("")}</ul>
</main>`
}
