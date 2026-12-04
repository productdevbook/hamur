import { Link, Outlet, useData } from "@hamur/adapter-solid"

export default function Parent() {
  const data = useData()
  return (
    <section>
      <h1>Parent</h1>
      <p>{`Parent data: ${JSON.stringify(data())}`}</p>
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
