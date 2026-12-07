import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return <h1>Photo {route.params.id}</h1>
})
