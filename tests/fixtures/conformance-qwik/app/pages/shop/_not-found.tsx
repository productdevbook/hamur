import { component$ } from "@qwik.dev/core"
import { useError } from "@hamur/adapter-qwik"

export default component$(() => {
  const error = useError()
  return <h2>{`K61 shop not found ${error.value?.status}`}</h2>
})
