import { Await, read, useData } from "@hamur/adapter-react"
import { getProduct, getReviews } from "#server"

export const reads = {
  product: read(getProduct, { id: "lamp" }),
  reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
}

export default function Streamed() {
  const { product, reviews } = useData(reads)
  return (
    <main>
      <h1>{product.name}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>} error={(error) => <p>{error.message}</p>}>
        {(list) => (
          <ul>
            {list.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
      </Await>
    </main>
  )
}
