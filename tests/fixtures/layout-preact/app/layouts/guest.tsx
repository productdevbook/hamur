import type { ComponentChildren } from "preact"

export default function GuestLayout({ children, collapsed }: { children?: ComponentChildren; collapsed?: boolean }) {
  return (
    <div>
      <header>Guest layout</header>
      <p>Collapsed {String(collapsed)}</p>
      {children}
    </div>
  )
}
