import { Link, Outlet } from "@hamur/adapter-html"

export default function Parent(): string {
  return `<main>
  <h1>Parent</h1>
  <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/parent/child", children: "Child" })}</nav>
  ${Outlet()}
</main>`
}
