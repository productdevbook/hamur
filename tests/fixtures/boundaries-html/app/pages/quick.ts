import { Link } from "@hamur/adapter-html"

export const meta = { layout: "counter" }

export default function Quick(): string {
  return `<main><h1>Quick page</h1>${Link({ to: "/slow", children: "Slow" })}${Link({ to: "/brisk", children: "Brisk" })}</main>`
}
