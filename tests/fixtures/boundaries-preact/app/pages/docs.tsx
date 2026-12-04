import { Outlet } from "@hamur/adapter-preact"

export default function Docs() {
  return (
    <section>
      <nav>Docs nav</nav>
      <Outlet />
    </section>
  )
}
