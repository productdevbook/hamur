import { Outlet } from "@hamur/adapter-react"

export default function Dash() {
  return (
    <section>
      <nav>Dash nav</nav>
      <Outlet />
    </section>
  )
}
