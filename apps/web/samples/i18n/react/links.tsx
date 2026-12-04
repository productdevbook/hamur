import { Link } from "@hamur/adapter-react"

export default function Nav() {
  return (
    <nav>
      <Link to="/about">About</Link>
      <Link to="/about" locale="ar">
        العربية
      </Link>
      <Link to="/about" locale={false}>
        Always the original path
      </Link>
    </nav>
  )
}
