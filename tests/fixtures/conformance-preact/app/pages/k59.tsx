import { Link, Outlet, useRouter } from "@hamur/adapter-preact"

export const meta = { layout: "k59" }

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
      <button onClick={() => void router.refresh("k59:a")}>Refresh a</button>
      <button onClick={() => void router.refresh()}>Refresh all</button>
      <Outlet />
    </section>
  )
}
