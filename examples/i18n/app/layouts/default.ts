import { Link, Outlet } from "@hamur/adapter-html"
import type { HamurLocale } from "@hamur/i18n"
import { useI18n, useLocale } from "@hamur/i18n/html"

export default function DefaultLayout(): string {
  const { localePath, switchLocalePath, t } = useI18n()
  const { locales } = useLocale()
  const switcher = locales
    .map((locale) => Link({ to: switchLocalePath(locale.code as HamurLocale), locale: false, children: locale.name }))
    .join(" ")
  return `<div><header><nav>${Link({ to: localePath("/"), children: t("nav.home") })}</nav><nav class="locales">${switcher}</nav></header>${Outlet()}</div>`
}
