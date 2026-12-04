import { Link, Outlet, useRoute } from "@hamur/adapter-html"

export default function App(): string {
  const nav = `<nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/about", children: "About" })}</nav>`
  return `<div class="root"><p>App root · route: ${useRoute().name}</p>${nav}${Outlet()}</div>`
}
