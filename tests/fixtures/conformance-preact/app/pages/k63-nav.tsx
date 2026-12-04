import { Link } from "@hamur/adapter-preact"

export default function K63Nav() {
  return (
    <main>
      <h1>K63 nav</h1>
      <p>
        <Link to="/items/12">K63 integer</Link>
      </p>
      <p>
        <Link to="/items/abc">K63 slug</Link>
      </p>
      <p>
        <Link to="/k63-validate/12">K63 validate ok</Link>
      </p>
      <p>
        <Link to="/k63-validate/abc">K63 validate refused</Link>
      </p>
      <p>
        <Link to="/k63-params/12">K63 params ok</Link>
      </p>
      <p>
        <Link to="/k63-params/abc">K63 params refused</Link>
      </p>
    </main>
  )
}
