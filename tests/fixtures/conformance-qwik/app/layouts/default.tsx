import { component$ } from "@qwik.dev/core"
import { Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  return (
    <div>
      <header>Conformance</header>
      <Outlet />
    </div>
  )
})
