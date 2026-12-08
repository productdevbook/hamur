import { component$, useSignal } from "@qwik.dev/core"

export default component$((props: { start?: number }) => {
  const count = useSignal(props.start ?? 0)
  return (
    <button type="button" id="tally" onClick$={() => count.value++}>
      Tally: {count.value}
    </button>
  )
})
