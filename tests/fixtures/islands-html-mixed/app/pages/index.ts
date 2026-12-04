import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import HtmlCounter from "../islands/HtmlCounter.ts"
import ReactCounter from "../islands/ReactCounter.tsx"
import SvelteCounter from "../islands/SvelteCounter.svelte"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Home(): string {
  return `<article><h1>Mixed</h1>${island(ReactCounter, { start: 2, label: "React" })}${island(SvelteCounter, { start: 3, label: "Svelte" })}${island(HtmlCounter, { start: 4, label: "Html" })}</article>`
}
