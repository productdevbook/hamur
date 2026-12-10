import { $, component$, useSignal } from "@qwik.dev/core"
import { usePreventNavigate } from "@hamur/adapter-qwik"

export default component$(() => {
  const prevented = useSignal(0)
  usePreventNavigate(
    $(() => {
      prevented.value++
      return true
    }),
  )
  return (
    <main>
      <h1>Prevent page</h1>
      <p id="prevented">Prevented: {prevented.value}</p>
    </main>
  )
})
