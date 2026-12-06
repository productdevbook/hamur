import { component$, useSignal } from "@qwik.dev/core"

export default component$((props: { label: string }) => {
  const seen = useSignal(false)
  return (
    <span class="badge" onClick$={() => (seen.value = true)}>
      {props.label}
      {seen.value ? "!" : ""}
    </span>
  )
})
