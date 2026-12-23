import { read, useData } from "@hamur/adapter-react"
import { listBooks } from "#server"

export const reads = { books: read(listBooks) }

export default function Books() {
  const { books } = useData(reads)
  return (
    <ul>
      {books.map((book) => (
        <li key={book.id}>{book.title}</li>
      ))}
    </ul>
  )
}
