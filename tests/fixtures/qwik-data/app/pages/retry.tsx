import { component$ } from "@qwik.dev/core"
import { useError, useState } from "@hamur/adapter-qwik"

export default component$(() => {
  const broken = useState("retry-broken", () => false)
  const error = useError()
  if (broken.value) throw new Error("thrown while the flag is set")
  return (
    <main>
      <h1>Retry page</h1>
      <p id="retry-use-error">useError: {error.value?.status ?? "none"}</p>
      <button type="button" id="break-retry" onClick$={() => (broken.value = true)}>
        Break the retry page
      </button>
    </main>
  )
})
