import { useHead } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"

export default function DefaultLayout({ children }: { children?: ComponentChildren }) {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  return (
    <div>
      <header>Conformance</header>
      {children}
    </div>
  )
}
