import { Link, Outlet } from "@hamur/adapter-preact"
import { useI18n, useLocale } from "@hamur/i18n/preact"

export default function App() {
  const { switchLocalePath, t } = useI18n()
  const { locales } = useLocale()
  return (
    <div>
      <h1>{t("home.title")}</h1>
      <nav>
        {locales.map((locale) => (
          <Link key={locale.code} to={switchLocalePath(locale.code)}>
            {locale.name}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
