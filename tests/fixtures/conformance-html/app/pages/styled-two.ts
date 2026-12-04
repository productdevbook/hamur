import { Link, useHead } from "@hamur/adapter-html"

export const meta = { layout: "styled" }

export default function StyledTwo(): string {
  useHead({ title: "Styled two", meta: [{ name: "description", content: "Styled two page" }] })
  return `<main><h1>Styled two</h1><p>${Link({ to: "/styled", children: "Styled one" })}</p></main>`
}
