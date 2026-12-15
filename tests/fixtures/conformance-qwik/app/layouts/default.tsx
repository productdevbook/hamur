import { component$ } from "@qwik.dev/core"
import { Outlet, useError, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  const error = useError()
  return (
    <div>
      <header>Conformance</header>
      {error.value ? <p>{`K61 layout error ${error.value.status}`}</p> : null}
      <Outlet />
    </div>
  )
})
