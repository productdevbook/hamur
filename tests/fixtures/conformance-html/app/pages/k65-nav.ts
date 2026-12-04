import { Link, useHead } from "@hamur/adapter-html"

export default function K65Nav(): string {
  useHead({ title: "K65 nav" })
  return `<main><h1>K65 nav</h1><p>${Link({ to: "/about", children: "K65 go about" })}</p><p>${Link({ to: "/k65-nav#k65-target", children: "K65 go target" })}</p><p id="k65-target">K65 target text</p></main>`
}
