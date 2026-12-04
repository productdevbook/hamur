import { Link, Outlet } from "@hamur/adapter-react"
import { useI18n } from "@hamur/i18n/react"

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
