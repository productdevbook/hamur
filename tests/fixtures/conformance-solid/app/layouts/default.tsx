import { useError, useHead } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"

export default function DefaultLayout(props: { children?: JSX.Element }) {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  const error = useError()
  return (
    <div>
      <header>Conformance</header>
      {error() ? <p>K61 layout error {error()!.status}</p> : null}
      {props.children}
    </div>
  )
}
