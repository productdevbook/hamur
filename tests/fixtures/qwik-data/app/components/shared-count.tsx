import { component$ } from "@qwik.dev/core"
import { useState } from "@hamur/adapter-qwik"

export const SharedCount = component$((props: { id: string }) => {
  const count = useState("count", () => 1)
  return (
    <p id={props.id}>
      Shared count: {count.value}
    </p>
  )
})
