import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData<{ note: string }>()
  return <p>{`Team Slow ${data.value?.note}`}</p>
})
