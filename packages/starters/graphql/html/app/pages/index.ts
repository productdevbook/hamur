import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../../shared/html.ts"

interface Book {
  id: string
  title: string
  author: string
}

export default function Books(): string {
  const books = useData<Book[]>()
  useHead({ title: "Books" })
  return `<main>
  <h1>{{name}}</h1>
  <p>The schema is in <code>server/graphql/schema.graphql</code>; the endpoint answers at <code>/api/graphql</code>.</p>
  <ul>${books.map((book) => "<li>" + escapeHtml(book.title) + " by " + escapeHtml(book.author) + "</li>").join("")}</ul>
</main>`
}
