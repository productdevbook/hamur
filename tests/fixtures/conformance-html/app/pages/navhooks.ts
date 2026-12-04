import { Link, Outlet } from "@hamur/adapter-html"

export default function NavHooks(): string {
  return `<section><h1>Hooks</h1><p>${Link({ to: "/navhooks", children: "Hooks home" })}</p><p>${Link({ to: "/navhooks/b", children: "Hooks B" })}</p>${Outlet()}</section>`
}
