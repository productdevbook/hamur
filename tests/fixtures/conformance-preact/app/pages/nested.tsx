import { Link, Outlet, useData } from "@hamur/adapter-preact"

export default function Parent() {
  return (
    <section>
      <p>Parent</p>
      <p>{`Parent data: ${JSON.stringify(useData())}`}</p>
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
