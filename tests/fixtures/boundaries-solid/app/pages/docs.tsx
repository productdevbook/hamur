import { Outlet } from "@hamur/adapter-solid"

export default function Docs() {
  return (
    <section>
      <nav>Docs nav</nav>
      <Outlet />
    </section>
  )
}
