import { Await, read, useData } from "@hamur/adapter-solid"
import { getProduct, getReviews } from "#server"

export const reads = {
  product: read(getProduct, { id: "lamp" }),
  reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
}

export default function Streamed() {
  const data = useData(reads)
  return (
    <main>
      <h1>{data().product.name}</h1>
      <Await resolve={data().reviews} fallback={<p>Loading reviews</p>} error={(error) => <p>{error.message}</p>}>
        {(list) => (
          <ul>
            {list.map((text) => (
              <li>{text}</li>
            ))}
          </ul>
        )}
      </Await>
    </main>
  )
}
