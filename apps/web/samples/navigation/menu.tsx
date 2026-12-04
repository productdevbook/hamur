import { Link } from "@hamur/adapter-react"

export default function Menu() {
  return (
    <nav>
      <Link to="/">Home</Link>
      <Link to="/about">About</Link>
      <Link to="/blog/hello">First post</Link>
    </nav>
  )
}
