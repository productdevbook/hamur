import { Link, Outlet, useMatches } from "@hamur/adapter-preact"

export default function Parent() {
  const data = useMatches().find((match) => match.name === "nested")?.data ?? null
  return (
    <section>
      <p>Parent</p>
      <p>{`Parent data: ${JSON.stringify(data)}`}</p>
      <p>
        <Link to="/nested/child">Child</Link>
      </p>
      <p>
        <Link to="/nested">Parent</Link>
      </p>
      <Outlet />
    </section>
  )
}
