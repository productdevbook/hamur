import { Link, useData, useHead } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import type { CmsMenuItem } from "@hamur/cms/server"
import { escapeHtml } from "../../shared/html.ts"

const item = ({ label, url, children }: CmsMenuItem): string =>
  `<li>${url ? Link({ to: url, children: escapeHtml(label) }) : escapeHtml(label)}${children?.length ? list(children) : ""}</li>`

const list = (items: CmsMenuItem[]): string => `<ul>${items.map(item).join("")}</ul>`

export default function DefaultLayout({ children }: HtmlProps): string {
  const menu = useData<{ menu: CmsMenuItem[] } | null>()?.menu ?? []
  useHead({ htmlAttrs: { lang: "en" } })
  return `<div>
  <header>
    ${Link({ to: "/", children: "{{name}}" })}
    <nav>${list(menu)}</nav>
  </header>
  ${children}
  <footer>${Link({ to: "/feed.xml", external: true, children: "RSS" })} ${Link({ to: "/admin", external: true, children: "Admin" })}</footer>
</div>`
}
