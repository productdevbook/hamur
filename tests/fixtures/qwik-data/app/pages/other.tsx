import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"
import { SharedCount } from "#app/components/shared-count.tsx"

export default component$(() => {
  useHead({ title: "Other page" })
  return (
    <main>
      <h1>Other page</h1>
      <SharedCount id="other-shared" />
    </main>
  )
})
