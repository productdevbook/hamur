import { component$, useSignal } from "@qwik.dev/core"
import "./tally.css"

export default component$((props: { label: string }) => {
  const count = useSignal(0)
  return (
    <button class="tally" onClick$={() => count.value++}>
      {`${props.label} ${count.value}`}
    </button>
  )
})
