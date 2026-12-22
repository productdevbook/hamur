import { component$ } from "@qwik.dev/core"
import { useDeferred } from "@hamur/adapter-qwik"

export default component$((props: { list: Promise<string[]> }) => {
  const list = useDeferred(props.list)
  return <p>{list.value.join()}</p>
})
