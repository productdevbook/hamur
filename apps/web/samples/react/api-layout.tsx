import type { ReactNode } from "react"
import { ClientOnly, Outlet } from "@hamur/adapter-react"

export default function Layout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <ClientOnly fallback={<span>Loading clock</span>}>
        <time>{new Date().toLocaleTimeString()}</time>
      </ClientOnly>
      <main>{children}</main>
      <Outlet />
    </div>
  )
}
