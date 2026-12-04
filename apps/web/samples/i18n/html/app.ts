import { Link, Outlet } from "@hamur/adapter-html"
import { useI18n, useLocale } from "@hamur/i18n/html"

export default function App(): string {
  const { switchLocalePath, t } = useI18n()
  const { locales } = useLocale()
  const nav = locales.map((locale) => Link({ to: switchLocalePath(locale.code), children: locale.name })).join("")
  return `<div><h1>${t("home.title")}</h1><nav>${nav}</nav>${Outlet()}</div>`
}
