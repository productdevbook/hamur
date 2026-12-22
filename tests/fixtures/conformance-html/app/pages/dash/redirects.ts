import { read } from "@hamur/adapter-html"
import { loadDashRedirects } from "#server"

export const reads = { dashRedirects: read(loadDashRedirects) }

export default function K61Redirects(): string {
  return `<h1>K61 redirects</h1>`
}
