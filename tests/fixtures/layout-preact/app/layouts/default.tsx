import type { ComponentChildren } from "preact"

export default function DefaultLayout({ children }: { children?: ComponentChildren }) {
  return (
    <div>
      <header>Default layout</header>
      {children}
    </div>
  )
}
