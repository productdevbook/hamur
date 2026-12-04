import { Link, Outlet, useHead } from "@hamur/adapter-html"

export default function DefaultLayout(): string {
  useHead({ htmlAttrs: { lang: "en" } })
  return `<div>
  <header>
    <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/about", children: "About" })} ${Link({ to: "/blog/hello", children: "Blog" })}</nav>
  </header>
  ${Outlet()}
</div>`
}
