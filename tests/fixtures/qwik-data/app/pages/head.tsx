import { component$, useSignal } from "@qwik.dev/core"
import {
  BodyAttrs,
  HeadLink,
  HeadMeta,
  HeadTitle,
  HtmlAttrs,
  useHead,
  useHeadSafe,
  useSeoMeta,
} from "@hamur/adapter-qwik"

export default component$(() => {
  const count = useSignal(0)
  useHead(() => ({ meta: [{ name: "count", content: String(count.value) }] }))
  useSeoMeta({ description: "The head page" })
  useHeadSafe({ script: [{ innerHTML: "alert(1)" }], meta: [{ name: "safe", content: "kept" }] })
  return (
    <main>
      <HeadTitle title="Head page" template="%s · Qwik" />
      <HeadMeta name="probe" content="head-meta" />
      <HeadLink rel="canonical" href="https://example.com/head" />
      <HtmlAttrs lang="en" />
      <BodyAttrs class="head-body" />
      <h1>Head page</h1>
      <button type="button" id="count" onClick$={() => count.value++}>
        Count {count.value}
      </button>
    </main>
  )
})
