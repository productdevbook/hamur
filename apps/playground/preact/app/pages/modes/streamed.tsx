import { Await, useData, read } from "@hamur/adapter-preact"

const getProduct = () => ({ title: "Lamp" })

const listReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }

export default function Streamed() {
  const { product, reviews } = useData(reads)
  return (
    <main>
      <h1>{product.title}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>}>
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
