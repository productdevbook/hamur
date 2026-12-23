import { read } from "@hamur/adapter-html"
import { loadK59Child } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59Child: read(loadK59Child) }

export default function K59Child(): string {
  return "<p>K59 child page</p>"
}
