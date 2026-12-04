import { Outlet } from "@hamur/adapter-preact"

export default function Shop() {
  return (
    <section>
      <nav>Shop nav</nav>
      <Outlet />
    </section>
  )
}
