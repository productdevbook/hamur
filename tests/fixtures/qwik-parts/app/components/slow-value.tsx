import { component$ } from "@qwik.dev/core"
import { useDeferred } from "@hamur/adapter-qwik"

export const SlowValue = component$((props: { value: Promise<number> }) => {
  const slow = useDeferred(props.value)
  return <p id="slow">Slow: {slow.value}</p>
})
