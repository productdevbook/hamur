import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import PreactCounter from "../islands/PreactCounter.tsx"
import SvelteCounter from "../islands/SvelteCounter.svelte"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Home(): string {
  return `<article><h1>Preact and Svelte</h1>${island(PreactCounter, { start: 2, label: "Preact" })}${island(SvelteCounter, { start: 3, label: "Svelte" })}</article>`
}
