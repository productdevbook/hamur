import { Link, Outlet } from "@hamur/adapter-preact"
import { useI18n } from "@hamur/i18n/preact"

export default function App() {
  const { switchLocalePath } = useI18n()
  return (
    <div>
      <nav>
        <Link to={switchLocalePath("en")} locale="en">
          English
        </Link>
        <Link to={switchLocalePath("fr")}>Français</Link>
        <Link to={switchLocalePath("ar")}>العربية</Link>
        <Link to="/about">About us</Link>
      </nav>
      <Outlet />
    </div>
  )
}
