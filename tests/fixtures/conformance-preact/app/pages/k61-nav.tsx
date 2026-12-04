import { Link } from "@hamur/adapter-preact"

export default function K61Nav() {
  return (
    <main>
      <h1>K61 nav</h1>
      <p>
        <Link to="/dash/broken">K61 broken</Link>
      </p>
      <p>
        <Link to="/dash/render-broken">K61 render broken</Link>
      </p>
      <p>
        <Link to="/dash/redirects">K61 redirects</Link>
      </p>
      <p>
        <Link to="/dash/fatal">K61 fatal</Link>
      </p>
      <p>
        <Link to="/shop/7">K61 shop</Link>
      </p>
      <p>
        <Link to="/slow">K61 slow</Link>
      </p>
    </main>
  )
}
