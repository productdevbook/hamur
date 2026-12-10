import { island } from "@hamur/adapter-html"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/svelte/Counter"

export default function Home(): string {
  return `<main><h1>Html host</h1>${island(First, { start: 1, label: "React" })}${island(Second, { start: 2, label: "Svelte" })}</main>`
}
