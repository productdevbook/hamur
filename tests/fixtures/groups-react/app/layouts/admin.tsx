import type { ReactNode } from "react"

export default function AdminLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>Admin layout</header>
      {children}
    </div>
  )
}
