import { Link, Outlet } from "@hamur/adapter-react"
import { useI18n, useLocale } from "@hamur/i18n/react"

export default function App() {
  const { switchLocalePath, localePath } = useI18n()
  const { code, locales } = useLocale()
  return (
    <div>
      <nav>
        <Link to={localePath("/about")}>About</Link>
        {locales.map((locale) => (
          <Link
            key={locale.code}
            to={switchLocalePath(locale.code)}
            aria-current={locale.code === code ? "true" : undefined}
          >
            {locale.name}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
