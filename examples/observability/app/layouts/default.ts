import { Link, Outlet, useHead } from "@hamur/adapter-html"

export default function DefaultLayout(): string {
  useHead({ htmlAttrs: { lang: "en" } })
  return `<div>
  <header>
    <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/hello/Ada", children: "Hello" })}</nav>
  </header>
  ${Outlet()}
</div>`
}
