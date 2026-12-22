import { component$ } from "@qwik.dev/core"
import { Link, Outlet, read, useRouter } from "@hamur/adapter-qwik"
import { loadMatches } from "#server"

export const meta = { layout: "matches" }

export const reads = { matches: read(loadMatches) }

export default component$(() => {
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
      <button onClick$={() => router.refresh(loadMatches)}>Invalidate matches</button>
      <Outlet />
    </section>
  )
})
