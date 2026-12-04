import type { ComponentChildren } from "preact"

export default function PlainLayout({ children }: { children?: ComponentChildren }) {
  return (
    <div>
      <header>Plain layout</header>
      {children}
    </div>
  )
}
