import { Link } from "@hamur/adapter-preact"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Link to="/data">Data files</Link>
    </main>
  )
}
