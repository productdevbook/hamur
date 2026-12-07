import { component$, useSignal, useTask$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  const tracked = useSignal("")
  useTask$(({ track }) => {
    tracked.value = track(() => route.path)
  })
  return (
    <div id="photo-modal">
      Photo modal {route.params.id}
      <p>Modal path {tracked.value}</p>
    </div>
  )
})
