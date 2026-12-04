import { Link, Outlet } from "@hamur/adapter-react"

export default function Feed() {
  return (
    <section>
      <Link to="/photo/1">Photo 1</Link>
      <Outlet name="modal" />
    </section>
  )
}
