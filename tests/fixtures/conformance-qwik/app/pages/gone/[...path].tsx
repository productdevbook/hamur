import { component$ } from "@qwik.dev/core"
import { setResponseStatus } from "@hamur/adapter-qwik"

export default component$(() => {
  setResponseStatus(404)
  return (
    <main>
      <h1>Gone</h1>
    </main>
  )
})
