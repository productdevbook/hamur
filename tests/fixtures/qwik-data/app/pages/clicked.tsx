import { component$, useSignal } from "@qwik.dev/core"

export default component$(() => {
  const broken = useSignal(false)
  if (broken.value) throw new Error("thrown by the page after a click")
  return (
    <main>
      <h1>Clicked page</h1>
      <button type="button" id="break-page" onClick$={() => (broken.value = true)}>
        Break the page
      </button>
    </main>
  )
})
