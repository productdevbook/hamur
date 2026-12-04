import { Link } from "@hamur/adapter-preact"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Link to="/post">Post</Link>
    </main>
  )
}
