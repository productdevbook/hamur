import { Link } from "@hamur/adapter-preact"

export default function Home() {
  return (
    <main>
      <h1>Remount</h1>
      <nav>
        <Link to="/u/1">Plain 1</Link>
        <Link to="/u/2">Plain 2</Link>
        <Link to="/k/1">Keyed 1</Link>
        <Link to="/k/2">Keyed 2</Link>
        <Link to="/t/a">Template a</Link>
        <Link to="/t/b">Template b</Link>
      </nav>
    </main>
  )
}
