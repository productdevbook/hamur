import { useAsyncData } from "@hamur/adapter-react"
import { listBooks } from "#server"

export default function Books() {
  const { data: books = [] } = useAsyncData(listBooks)
  return (
    <ul>
      {books.map((book) => (
        <li key={book.id}>{book.title}</li>
      ))}
    </ul>
  )
}
