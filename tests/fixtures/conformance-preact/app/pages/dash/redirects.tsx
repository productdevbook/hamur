import { read } from "@hamur/adapter-preact"
import { loadDashRedirects } from "#server"

export const reads = { dashRedirects: read(loadDashRedirects) }

export default function K61Redirects() {
  return <h1>K61 redirects</h1>
}
