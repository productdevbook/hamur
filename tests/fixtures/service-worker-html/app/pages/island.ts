import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function IslandPage(): string {
  return `<main><h1>Island</h1>${island(Counter, { label: "Counter" })}</main>`
}
