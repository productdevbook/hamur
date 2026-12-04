import { Outlet } from "@hamur/adapter-react"

export default function Dash() {
  return (
    <section>
      <main>
        <Outlet />
      </main>
      <aside>
        <Outlet name="team" />
      </aside>
    </section>
  )
}
