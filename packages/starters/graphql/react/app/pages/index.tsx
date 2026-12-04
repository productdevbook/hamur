import { useData, useHead } from "@hamur/adapter-react"

interface Book {
  id: string
  title: string
  author: string
}

export default function Books() {
  const books = useData<Book[]>()
  useHead({ title: "Books" })
  return (
    <main>
      <h1>{"{{name}}"}</h1>
      <p>
        The schema is in <code>server/graphql/schema.graphql</code>; the endpoint answers at <code>/api/graphql</code>.
      </p>
      <ul>
        {books.map((book) => (
          <li key={book.id}>
            {book.title} by {book.author}
          </li>
        ))}
      </ul>
    </main>
  )
}
