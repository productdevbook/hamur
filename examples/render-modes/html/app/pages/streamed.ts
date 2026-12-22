import { Await, useData, read } from "@hamur/adapter-html"

const getProduct = () => ({ title: "Lamp" })

const listReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Streamed(): string {
  const { product, reviews } = useData(reads)
  const list = Await(reviews, {
    fallback: "<p>Loading reviews</p>",
    then: (items) => `<ul>${items.map((text) => `<li>${escape(text)}</li>`).join("")}</ul>`,
  })
  return `<main><h1>${escape(product.title)}</h1>${list}</main>`
}
