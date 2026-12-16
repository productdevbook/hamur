import { Outlet, useHead } from "@hamur/adapter-html"

export default function ThemeLayout(): string {
  useHead({ htmlAttrs: { lang: "en" } })
  return `<div class="theme-layout">
  <header><strong>Acme admin</strong></header>
  ${Outlet()}
</div>`
}
