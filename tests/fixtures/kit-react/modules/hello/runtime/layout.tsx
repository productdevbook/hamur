import { Outlet } from "@hamur/adapter-react"

export default function ModuleLayout() {
  return (
    <main className="module-layout">
      <Outlet />
    </main>
  )
}
