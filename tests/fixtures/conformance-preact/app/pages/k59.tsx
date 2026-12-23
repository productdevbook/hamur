import { Link, Outlet, read, useRouter } from "@hamur/adapter-preact"
import { loadK59 } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59: read(loadK59) }

export default function K59() {
  const router = useRouter()
  return (
    <section>
      <h1>K59</h1>
      <p>
        <Link to="/k59/child">K59 child</Link>
      </p>
      <p>
        <Link to="/k59">K59 parent</Link>
      </p>
      <button onClick={() => void router.refresh(loadK59)}>Refresh a</button>
      <button onClick={() => void router.refresh()}>Refresh all</button>
      <Outlet />
    </section>
  )
}
