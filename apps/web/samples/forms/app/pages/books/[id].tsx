import { useData } from "@hamur/adapter-react"

export default function Book() {
  const { book } = useData<{ book: { title: string } }>()
  return <h1>{book.title}</h1>
}
