import { Link } from "@hamur/adapter-react"

export default function Lamps() {
  return (
    <nav>
      <Link to={{ path: "/search", query: { q: "lamp", page: 2 } }}>All lamps</Link>
      <Link to={{ name: "blog-slug", params: { slug: "hello" } }}>First post</Link>
      <Link to={{ query: { sort: "price" } }}>By price</Link>
    </nav>
  )
}
