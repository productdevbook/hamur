import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({
    title: "Head",
    titleTemplate: "%s · Conformance",
    meta: [{ name: "description", content: "Conformance head" }],
    htmlAttrs: { lang: "tr" },
  })
  return (
    <main>
      <h1>Head</h1>
    </main>
  )
})
