import { island } from "@hamur/adapter-html"
import Pager from "#app/islands/react/Pager"

export default function Prevented(): string {
  return `<main><h1>Prevented</h1>${island(Pager, {})}<p id="end" style="margin-top:3000px">End</p></main>`
}
