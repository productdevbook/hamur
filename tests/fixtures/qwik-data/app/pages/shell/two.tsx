import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ title: "Two" })
  return <h2>Shell two</h2>
})
