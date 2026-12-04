import { Link, Outlet, useRouter } from "@hamur/adapter-preact"

export const meta = { layout: "matches" }

export default function Matches() {
  const router = useRouter()
  return (
    <section>
      <h1>Matches</h1>
      <p>
        <Link to="/matches/child">Matches child</Link>
      </p>
      <p>
        <Link to="/matches">Matches parent</Link>
      </p>
      <button onClick={() => void router.refresh("matches:parent")}>Invalidate matches</button>
      <Outlet />
    </section>
  )
}
