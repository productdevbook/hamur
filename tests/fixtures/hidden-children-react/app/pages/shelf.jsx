import { Outlet } from "@hamur/adapter-react"

export default function Shelf() {
  return (
    <section>
      <h1>Shelf</h1>
      <Outlet />
    </section>
  )
}
