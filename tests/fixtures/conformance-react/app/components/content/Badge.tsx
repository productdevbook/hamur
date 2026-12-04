import type { ReactNode } from "react"

export default function Badge({ color, children }: { color: string; children?: ReactNode }) {
  return (
    <span className="badge" data-color={color}>
      {children}
    </span>
  )
}
