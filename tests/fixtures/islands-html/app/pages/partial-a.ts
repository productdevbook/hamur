import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function PartialA(): string {
  return `<div data-hamur-swap><aside id="sidebar"><a href="/partial-b">To B</a>${island(Counter, { start: 1, label: "Side" })}</aside><hamur-partial name="main"><main id="main"><h1>Partial A</h1></main></hamur-partial></div>`
}
