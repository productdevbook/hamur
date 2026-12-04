import { Link } from "@hamur/adapter-preact"

export default function K64Nav() {
  return (
    <main>
      <h1>K64 nav</h1>
      <p>
        <Link to="/k64-fade">K64 go fade</Link>
      </p>
      <p>
        <Link to="/k64-vt">K64 go view transition</Link>
      </p>
      <p>
        <Link to="/about">K64 go about</Link>
      </p>
    </main>
  )
}
