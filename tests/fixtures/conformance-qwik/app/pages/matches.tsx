import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useRouter } from "@hamur/adapter-qwik"

export const meta = { layout: "matches" }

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
      <button onClick$={() => router.refresh("matches:parent")}>Invalidate matches</button>
      <Outlet />
    </section>
  )
})
