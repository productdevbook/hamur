import type { ReactNode } from "react"

export default function PlainLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>Plain layout</header>
      {children}
    </div>
  )
}
