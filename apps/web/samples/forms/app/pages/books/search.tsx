import { read, searchParam, useData } from "@hamur/adapter-react"
import { searchBooks } from "#server"

export const reads = { found: read(searchBooks, { q: searchParam("q") }) }

export default function SearchBooks() {
  const { found } = useData(reads)
  return (
    <form>
      <input name="q" aria-label="Title" />
      <button>Search</button>
      <p>{found.join(", ") || "Nothing found"}</p>
    </form>
  )
}
