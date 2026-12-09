import { component$ } from "@qwik.dev/core"
import { Outlet, useData } from "@hamur/adapter-qwik"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: k78auth }

export default component$(() => {
  const data = useData()
  return (
    <section>
      <p>K62 group layout</p>
      <p>{`K62 group data: ${JSON.stringify(data.value)}`}</p>
      <Outlet />
    </section>
  )
})
