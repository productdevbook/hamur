import { Outlet } from "@hamur/adapter-preact"

export default function Fail() {
  return (
    <section>
      <nav>Fail nav</nav>
      <Outlet />
    </section>
  )
}
