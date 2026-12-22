import { Await, useData, read } from "@hamur/adapter-solid"

const getProduct = () => ({ title: "Lamp" })

const listReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }

export default function Streamed() {
  const data = useData(reads)
  return (
    <main>
      <h1>{data().product.title}</h1>
      <Await resolve={data().reviews} fallback={<p>Loading reviews</p>}>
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
