import { island } from "@hamur/adapter-html"
import Counter from "../../islands/Counter.ts"

export const meta = { hydrate: "islands" }

export default function Page(): string {
  return `<article><h1>Island page</h1>${island(Counter, { start: 2 }, { on: "visible" })}</article>`
}
