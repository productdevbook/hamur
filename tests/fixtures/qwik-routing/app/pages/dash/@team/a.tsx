import { component$ } from "@qwik.dev/core"
import { useOutletContext } from "@hamur/adapter-qwik"

export default component$(() => {
  const context = useOutletContext<{ label: string; path: string }>()
  return (
    <>
      <p>Team A {context.label}</p>
      <p>Team path {context.path}</p>
    </>
  )
})
