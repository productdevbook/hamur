import { param, read, useData } from "@hamur/adapter-html"
import { getBook, getStock } from "#server"

export const reads = {
  book: read(getBook, { id: param("id") }),
  stock: read(getStock, { id: param("id") }),
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Book(): string {
  const { book, stock } = useData(reads)
  return `<main>
  <h1>${escape(book.title)}</h1>
  <p>${stock.left} left</p>
</main>`
}
