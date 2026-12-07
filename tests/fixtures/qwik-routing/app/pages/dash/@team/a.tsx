import { component$ } from "@qwik.dev/core"
import { useOutletContext } from "@hamur/adapter-qwik"

export default component$(() => {
  const context = useOutletContext<{ label: string }>()
  return <p>Team A {context.label}</p>
})
