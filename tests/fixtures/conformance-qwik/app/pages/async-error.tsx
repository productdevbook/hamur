import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"

export default component$(() => {
  const entry = useAsyncData(
    "k35",
    $(async (): Promise<string> => {
      throw new Error("k35-secret")
    }),
  )
  return (
    <main>
      <h1>Async error</h1>
      <p>{`Error: ${entry.error?.message} (${entry.error?.status})`}</p>
    </main>
  )
})
