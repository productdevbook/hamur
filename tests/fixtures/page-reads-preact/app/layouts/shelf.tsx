import { read } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

export default function ShelfLayout({ children }: { children?: ComponentChildren }) {
  return (
    <div>
      <header>Shelf</header>
      {children}
    </div>
  )
}
