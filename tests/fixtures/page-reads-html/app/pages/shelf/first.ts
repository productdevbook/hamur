import { Link, useData } from "@hamur/adapter-html"
import { reads } from "../../layouts/shelf.ts"

export const meta = { layout: "shelf" }

export default function FirstShelf(): string {
  return `<main><h1>First shelf</h1><p>Visit ${useData(reads).visit.run} of the shelf</p>${Link({ to: "/shelf/second", children: "Second" })}</main>`
}
