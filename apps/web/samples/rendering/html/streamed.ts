import { Await, useData } from "@hamur/adapter-html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Streamed(): string {
  const { title, reviews } = useData<{ title: string; reviews: Promise<string[]> }>()
  const list = Await(reviews, {
    fallback: "<p>Loading reviews</p>",
    then: (items) => `<ul>${items.map((text) => `<li>${escape(text)}</li>`).join("")}</ul>`,
    error: (error) => `<p>${escape(error.message)}</p>`,
  })
  return `<main><h1>${escape(title)}</h1>${list}</main>`
}
