import { useAsyncData } from "@hamur/adapter-react"
import { listBooks } from "#server"

export default function BookCount() {
  const { data: books = [], refresh } = useAsyncData(listBooks)
  return (
    <button type="button" onClick={() => void refresh()}>
      {books.length} books, reload
    </button>
  )
}
