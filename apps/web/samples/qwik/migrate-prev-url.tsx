import { component$, useSignal, useTask$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  const current = useSignal(route.path)
  const prevUrl = useSignal<string | undefined>(undefined)

  useTask$(({ track }) => {
    const path = track(() => route.path)
    if (path === current.value) return
    prevUrl.value = current.value
    current.value = path
  })

  return <p>{prevUrl.value ? `from ${prevUrl.value}` : "first page"}</p>
})
