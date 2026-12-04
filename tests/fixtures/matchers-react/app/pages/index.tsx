import { Link } from "@hamur/adapter-react"

export default function Home() {
  return (
    <main>
      <h1>Matchers</h1>
      <p>
        <Link to="/items/12">Integer link</Link>
      </p>
      <p>
        <Link to="/items/abc">Slug link</Link>
      </p>
      <p>
        <Link to={{ name: "items-id", params: { id: "7" } }}>Named link</Link>
      </p>
    </main>
  )
}
