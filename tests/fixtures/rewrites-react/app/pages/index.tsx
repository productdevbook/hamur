import { Link, useRoute } from "@hamur/adapter-react"

export default function Home() {
  const route = useRoute()
  return (
    <main>
      <h1>Home</h1>
      <p>{`Path ${route.path}`}</p>
      <Link to="/old/a">Old a</Link>
      <Link to="/admin">Admin</Link>
      <Link to="/de/ueber-uns">Ueber uns</Link>
      <Link to="/tenants/acme/a">Acme a</Link>
      <Link to="/boom">Boom</Link>
    </main>
  )
}
