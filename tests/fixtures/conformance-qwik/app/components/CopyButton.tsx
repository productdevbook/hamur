import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"
import copy from "./copy.ts?script"

export default component$(() => {
  useHead({ script: [copy] })
  return (
    <button type="button" data-copy="">
      Copy
    </button>
  )
})
