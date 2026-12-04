import { Outlet } from "@hamur/adapter-react"

export default function AppShell() {
  return (
    <div>
      <header>My app</header>
      <Outlet />
    </div>
  )
}
