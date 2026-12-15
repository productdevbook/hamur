import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Search from "../islands/Search.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page(): string {
  return `<main><h1>Search</h1>${island(Search)}</main>`
}
