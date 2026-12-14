import { useError, useHead } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"

export default function DefaultLayout({ children }: { children?: ComponentChildren }) {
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
