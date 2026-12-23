import { Await, param, read, useData, useHead } from "@hamur/adapter-react"
import { getBook, listReviews } from "#server"

export const reads = {
  book: read(getBook, { id: param("id") }),
  reviews: read(listReviews, { id: param("id") }, { lazy: true }),
}

export default function Book() {
  const { book, reviews } = useData(reads)
  useHead({ title: book.title })
  return (
    <main>
      <h1>{book.title}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>}>
        {(list) => <p>{list.length} reviews</p>}
      </Await>
    </main>
  )
}
