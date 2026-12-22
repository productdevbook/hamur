import { Link, read, useData } from "@hamur/adapter-html"
import { getVisit } from "#server"

export const meta = { layout: false }

export const reads = { visit: read(getVisit) }

export default function Twin(): string {
  return `<main><h1>Twin</h1><p>Visit ${useData(reads).visit.run} of the twin</p>${Link({ to: "/twin/b", children: "Other twin" })}</main>`
}
