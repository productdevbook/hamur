import { useHead } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  return (
    <div>
      <header>Conformance</header>
      {children}
    </div>
  )
}
