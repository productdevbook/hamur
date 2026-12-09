import { component$ } from "@qwik.dev/core"
import { useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData<{ text: string }>()
  return (
    <main>
      <h1>Big data</h1>
      <p>{`Big: ${data.value.text.length} ${data.value.text.slice(-3)}`}</p>
    </main>
  )
})
