import { Link } from "@hamur/adapter-preact"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Link to="/dash/broken">Dash broken</Link>
      <Link to="/dash/render-broken">Dash render-broken</Link>
      <Link to="/shop/7">Shop 7</Link>
    </main>
  )
}
