import { useError, useHead } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  const error = useError()
  return (
    <div>
      <header>Conformance</header>
      {error ? <p>K61 layout error {error.status}</p> : null}
      {children}
    </div>
  )
}
