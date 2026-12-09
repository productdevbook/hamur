import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData<{ broken: boolean }>()
  if (data.value.broken) throw new Error("K61 render broke")
  return <h1>K61 render ok</h1>
})
