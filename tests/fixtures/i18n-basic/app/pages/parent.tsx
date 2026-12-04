import { Outlet } from "@hamur/adapter-react"

export default function Parent() {
  return (
    <section>
      <h1>Parent</h1>
      <Outlet />
    </section>
  )
}
