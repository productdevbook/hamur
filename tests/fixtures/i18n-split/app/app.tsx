import { Link, Outlet } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

export default function App() {
  const { t } = useI18n()
  return (
    <div>
      <nav>
        <Link to="/">{t("nav.home")}</Link>
        <Link to="/about">{t("nav.about")}</Link>
      </nav>
      <Outlet />
    </div>
  )
}
