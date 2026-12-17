import { component$ } from "@qwik.dev/core"
import { useError } from "@hamur/adapter-qwik"

export default component$(() => {
  const error = useError()
  return <p>{`Team failed ${error.value?.status}`}</p>
})
