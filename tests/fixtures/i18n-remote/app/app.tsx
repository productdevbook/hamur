import { Link, Outlet } from "@hamur/adapter-react"

export default function App() {
  return (
    <div>
      <nav>
        <Link to="/" locale="en">
          EN
        </Link>
        <Link to="/" locale="fr">
          FR
        </Link>
      </nav>
      <Outlet />
    </div>
  )
}
