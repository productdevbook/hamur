import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Single(): string {
  return `<article><h1>Single</h1>${island(Counter, { start: 2, label: "Likes" })}</article>`
}
