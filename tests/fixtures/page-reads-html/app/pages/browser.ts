import { read, useData } from "@hamur/adapter-html"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

export default function Browser(): string {
  return `<main><h1>Browser</h1><p>Visit ${useData(reads).visit.run} of the browser</p></main>`
}
