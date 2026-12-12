import type { ReactNode } from "react"

export default function Default({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>refusal-layout-marker</header>
      {children}
    </div>
  )
}
