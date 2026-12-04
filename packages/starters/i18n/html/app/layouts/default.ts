import { Link } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import type { HamurLocale } from "@hamur/i18n"
import { useI18n, useLocale } from "@hamur/i18n/html"
import { escapeHtml } from "../../shared/html.ts"

export default function DefaultLayout({ children }: HtmlProps): string {
  const { t, localePath, switchLocalePath } = useI18n()
  const { locales } = useLocale()
  const links = [
    Link({ to: localePath("/"), children: escapeHtml(t("nav.home")) }),
    Link({ to: localePath("/about"), children: escapeHtml(t("nav.about")) }),
  ]
  const switcher = locales.map((locale) =>
    Link({ to: switchLocalePath(locale.code as HamurLocale), children: escapeHtml(locale.name) }),
  )
  return `<div>
  <header>
    <nav>${links.join(" ")}</nav>
    <nav>${switcher.join(" ")}</nav>
  </header>
  ${children}
</div>`
}
