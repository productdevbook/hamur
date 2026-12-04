import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Plain from "../components/Plain.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Outside(): string {
  return island(Plain)
}
