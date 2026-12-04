import { Link } from "@hamur/adapter-html"

export default function K62Profile(): string {
  return `<main><h1>K62 Profile</h1><p>${Link({ to: "/settings", children: "K62 settings" })}</p></main>`
}
