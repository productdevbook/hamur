import { component$ } from "@qwik.dev/core"
import { useState } from "@hamur/adapter-qwik"

export default component$(() => {
  const greeting = useState("greeting", () => "server")
  return (
    <main>
      <h1>{`State: ${greeting.value}`}</h1>
    </main>
  )
})
