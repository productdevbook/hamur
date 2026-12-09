import { component$ } from "@qwik.dev/core"
import { useError } from "@hamur/adapter-qwik"

export default component$(() => {
  const error = useError()
  return <h1>{`K61 page not found ${error.value?.status}`}</h1>
})
