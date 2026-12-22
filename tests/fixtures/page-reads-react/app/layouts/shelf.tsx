import { read } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

export default function ShelfLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>Shelf</header>
      {children}
    </div>
  )
}
