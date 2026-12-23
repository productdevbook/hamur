import { Await, read, useData } from "@hamur/adapter-html"
import { getProduct, getReviews } from "#server"

export const reads = {
  product: read(getProduct, { id: "lamp" }),
  reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Streamed(): string {
  const { product, reviews } = useData(reads)
  const list = Await(reviews, {
    fallback: "<p>Loading reviews</p>",
    then: (items) => `<ul>${items.map((text) => `<li>${escape(text)}</li>`).join("")}</ul>`,
    error: (error) => `<p>${escape(error.message)}</p>`,
  })
  return `<main><h1>${escape(product.name)}</h1>${list}</main>`
}
