import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import BrowserBroken from "../islands/BrowserBroken.ts"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Failing(): string {
  return `<main><h1>Failing</h1>${island(Counter, { start: 1, label: "Html" })}${island(BrowserBroken, {})}</main>`
}
