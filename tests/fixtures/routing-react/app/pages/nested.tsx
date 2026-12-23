import { read } from "hamur/app"
import type { ReactNode } from "react"
import { loadNested } from "#server"

export const reads = { nested: read(loadNested) }

export default function Nested({ children }: { children?: ReactNode }) {
  return (
    <article>
      <h1>Parent</h1>
      {children}
    </article>
  )
}
