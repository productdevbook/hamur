import { Link } from "@hamur/adapter-preact"

export default function K66Nav() {
  return (
    <main>
      <h1>K66 nav</h1>
      <p>
        <Link to="/slow">K66 go slow</Link>
      </p>
      <p>
        <Link to="/k66-brief" prefetch={false}>
          K66 go brief
        </Link>
      </p>
      <p>
        <Link to="/about">K66 go about</Link>
      </p>
    </main>
  )
}
