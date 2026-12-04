import { Link } from "@hamur/adapter-html"

export default function K62Nav(): string {
  return `<main><h1>K62 nav</h1><p>${Link({ to: "/settings", children: "K62 settings" })}</p><p>${Link({ to: "/profile", children: "K62 profile" })}</p><p>${Link({ to: "/k62-report", children: "K62 report" })}</p><p>${Link({ to: "/k62-plain", children: "K62 plain" })}</p><p>${Link({ to: "/settings/print", children: "K62 print" })}</p></main>`
}
