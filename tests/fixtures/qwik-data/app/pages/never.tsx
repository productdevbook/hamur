import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"

export default component$(() => {
  const entry = useAsyncData(
    "never",
    $(() => new Promise<string>(() => {})),
  )
  return (
    <main>
      <h1>Never page</h1>
      <p id="never">Never: {entry.data}</p>
    </main>
  )
})
