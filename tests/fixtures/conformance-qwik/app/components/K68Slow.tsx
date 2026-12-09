import { component$ } from "@qwik.dev/core"
import { useDeferred } from "@hamur/adapter-qwik"

export default component$((props: { value: Promise<number> }) => {
  const slow = useDeferred(props.value)
  return <p id="k68-slow">{`K68 slow: ${slow.value}`}</p>
})
