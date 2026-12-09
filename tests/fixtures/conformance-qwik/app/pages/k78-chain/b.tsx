import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData()
  return (
    <main>
      <h1>K78 chain b</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
