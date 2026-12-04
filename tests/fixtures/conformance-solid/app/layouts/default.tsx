import { useHead } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"

export default function DefaultLayout(props: { children?: JSX.Element }) {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  return (
    <div>
      <header>Conformance</header>
      {props.children}
    </div>
  )
}
