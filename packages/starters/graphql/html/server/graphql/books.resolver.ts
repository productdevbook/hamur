import { defineResolvers } from "hamur/server"

interface Book {
  id: string
  title: string
  author: string
}

const books: Book[] = [
  { id: "1", title: "Kindred", author: "Octavia E. Butler" },
  { id: "2", title: "The Left Hand of Darkness", author: "Ursula K. Le Guin" },
]

export default defineResolvers({
  Query: {
    books: (_parent, { first }) => books.slice(0, first ?? 10),
    book: (_parent, { id }) => books.find((book) => book.id === id) ?? null,
  },
  Mutation: {
    addBook: (_parent, { title, author }) => {
      const book = { id: String(books.length + 1), title, author }
      books.unshift(book)
      return book
    },
  },
})
