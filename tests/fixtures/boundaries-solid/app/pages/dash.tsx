import { Outlet } from "@hamur/adapter-solid"

export default function Dash() {
  return (
    <section>
      <nav>Dash nav</nav>
      <Outlet />
    </section>
  )
}
