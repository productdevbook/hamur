import { Outlet } from "@hamur/adapter-solid"

export default function Shop() {
  return (
    <section>
      <nav>Shop nav</nav>
      <Outlet />
    </section>
  )
}
