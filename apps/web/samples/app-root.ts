import { Link, Outlet } from "@hamur/adapter-html"

export default function App(): string {
  const nav = `<nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/about", children: "About" })}</nav>`
  return `<div>${nav}${Outlet()}</div>`
}
