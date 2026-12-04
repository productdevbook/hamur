import { Link } from "@hamur/adapter-preact"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Link to="/terms">Terms</Link>
      <Link to="/docs/a">Doc a</Link>
      <Link to="/docs/b">Doc b</Link>
      <Link to="/disk">Disk</Link>
    </main>
  )
}
