import { Outlet } from "@hamur/adapter-preact"

export default function Dash() {
  return (
    <section>
      <nav>Dash nav</nav>
      <Outlet />
    </section>
  )
}
