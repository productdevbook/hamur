import { Link, Outlet, useHead } from "@hamur/adapter-html"

export default function BaseLayout(): string {
  useHead({ htmlAttrs: { lang: "en" } })
  return `<div class="base-layout">
  <header>
    <nav>${Link({ to: "/", children: "Acme" })}</nav>
  </header>
  ${Outlet()}
</div>`
}
