import { component$ } from "@qwik.dev/core"
import { useFetch, useHead, useSeoMeta } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<number>("/api/n")
  useHead(() => ({ title: `Data ${fetched.data ?? "none"}` }))
  useSeoMeta(() => ({ description: `seo-${fetched.data ?? "none"}` }))
  return (
    <main>
      <p>{`Head data: ${fetched.data ?? "none"}`}</p>
    </main>
  )
})
