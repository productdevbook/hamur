import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function PartialB(): string {
  return `<div data-hamur-swap><aside id="sidebar"><a href="/partial-a">To A</a>${island(Counter, { start: 1, label: "Side" })}</aside><hamur-partial name="main"><main id="main"><h1>Partial B</h1></main></hamur-partial></div>`
}
