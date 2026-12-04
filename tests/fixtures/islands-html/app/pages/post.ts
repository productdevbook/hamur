import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"
import { PAGE_TEXT } from "../heavy.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Post(): string {
  return `<article><h1>${PAGE_TEXT}</h1>${island(Counter, { start: 2, label: "Likes" }, { on: "visible" })}</article>`
}
