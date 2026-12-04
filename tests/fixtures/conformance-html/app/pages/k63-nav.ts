import { Link } from "@hamur/adapter-html"

export default function K63Nav(): string {
  return `<main><h1>K63 nav</h1><p>${Link({ to: "/items/12", children: "K63 integer" })}</p><p>${Link({ to: "/items/abc", children: "K63 slug" })}</p><p>${Link({ to: "/k63-validate/12", children: "K63 validate ok" })}</p><p>${Link({ to: "/k63-validate/abc", children: "K63 validate refused" })}</p><p>${Link({ to: "/k63-params/12", children: "K63 params ok" })}</p><p>${Link({ to: "/k63-params/abc", children: "K63 params refused" })}</p></main>`
}
