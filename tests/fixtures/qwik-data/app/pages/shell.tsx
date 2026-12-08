import { component$ } from "@qwik.dev/core"
import { Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ titleTemplate: "%s | Shell" })
  return (
    <section>
      <h1>Shell</h1>
      <Outlet />
    </section>
  )
})
