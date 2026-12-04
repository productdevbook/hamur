import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function PartialTwice(): string {
  return `<hamur-partial name="main"><p>one</p></hamur-partial>${island(Counter, { start: 1, label: "Twice" })}<hamur-partial name="main"><p>two</p></hamur-partial>`
}
