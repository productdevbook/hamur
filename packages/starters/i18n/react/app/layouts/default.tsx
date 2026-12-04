import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"
import type { HamurLocale } from "@hamur/i18n"
import { useI18n, useLocale } from "@hamur/i18n/react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  const { t, localePath, switchLocalePath } = useI18n()
  const { locales } = useLocale()
  return (
    <div>
      <header>
        <nav>
          <Link to={localePath("/")}>{t("nav.home")}</Link> <Link to={localePath("/about")}>{t("nav.about")}</Link>
        </nav>
        <nav>
          {locales.map((locale) => (
            <Link key={locale.code} to={switchLocalePath(locale.code as HamurLocale)}>
              {locale.name}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  )
}
