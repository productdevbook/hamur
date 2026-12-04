import type { ReactNode } from "react"

export default function GuestLayout({ children, collapsed }: { children?: ReactNode; collapsed?: boolean }) {
  return (
    <div>
      <header>Guest layout</header>
      <p>Collapsed {String(collapsed)}</p>
      {children}
    </div>
  )
}
