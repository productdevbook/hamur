import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Go from "../islands/Go.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Home(): string {
  return `<h1>Home</h1>${island(Go, { label: "Go" })}`
}
