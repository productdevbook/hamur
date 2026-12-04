import { useFetch } from "@hamur/adapter-react"

export default function Authors() {
  const { data: authors = [] } = useFetch<Array<{ id: number; name: string }>>("https://api.example.com/authors")
  return (
    <ul>
      {authors.map((author) => (
        <li key={author.id}>{author.name}</li>
      ))}
    </ul>
  )
}
