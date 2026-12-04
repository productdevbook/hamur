import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Never(): string {
  return island(Counter, { start: 0, label: "x" }, { on: "never" as "load" })
}
