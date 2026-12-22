import { Outlet, read } from "@hamur/adapter-react"
import { loadAdminTools } from "#server"

export const reads = { adminTools: read(loadAdminTools) }

export default function Tools() {
  return (
    <div>
      <p>Tools wrapper</p>
      <Outlet />
    </div>
  )
}
