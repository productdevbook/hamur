import { Link, useLayout } from "@hamur/adapter-html"

export default function Home(): string {
  return `<main><h1>Home page</h1><p>Layout ${String(useLayout().name)}</p>${Link({ to: "/guest", children: "Guest" })}${Link({ to: "/held?late=1", children: "Late" })}${Link({ to: "/held", children: "Held" })}</main>`
}
