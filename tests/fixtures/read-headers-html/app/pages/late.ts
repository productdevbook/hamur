import { Await, read, useData } from "@hamur/adapter-html"
import { getLate } from "#server"

export const meta = { layout: "me" }

export const reads = { late: read(getLate, undefined, { lazy: true }) }

export default function Late(): string {
  const shown = Await(useData(reads).late, { fallback: "<p>On its way</p>", then: (text) => `<p>${text}</p>` })
  return `<main>${shown}</main>`
}
