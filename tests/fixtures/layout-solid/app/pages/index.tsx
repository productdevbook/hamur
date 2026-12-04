import { Link, useLayout } from "@hamur/adapter-solid"

export default function Home() {
  const layout = useLayout()
  return (
    <main>
      <h1>Home page</h1>
      <p>Layout {String(layout().name)}</p>
      <Link to="/guest">Guest</Link>
      <Link to="/held?late=1">Late</Link>
      <Link to="/held">Held</Link>
    </main>
  )
}
