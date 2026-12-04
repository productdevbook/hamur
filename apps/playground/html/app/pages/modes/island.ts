import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page(): string {
  return `<article><h1>Island page</h1>${island(Counter, { start: 2 }, { on: "visible" })}</article>`
}
