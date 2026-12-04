import { Link, Outlet } from "@hamur/adapter-html"
import type { HamurLocale } from "@hamur/i18n"
import { useI18n, useLocale } from "@hamur/i18n/html"

export default function DefaultLayout(): string {
  const { localePath, switchLocalePath, t } = useI18n()
  const { locales } = useLocale()
  const links = [
    Link({ to: localePath("/"), children: t("nav.home") }),
    Link({ to: localePath("/about"), children: t("nav.about") }),
    Link({ to: localePath("/guide"), children: t("nav.guide") }),
  ]
  const switcher = locales
    .map((locale) => Link({ to: switchLocalePath(locale.code as HamurLocale), children: locale.name }))
    .join(" ")
  return `<div><header><nav>${links.join(" ")}</nav><nav class="locales">${switcher}</nav></header>${Outlet()}</div>`
}
