import { component$ } from "@qwik.dev/core"
import { param, read, useData, useHead, useResponseHeader } from "@hamur/adapter-qwik"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }

export default component$(() => {
  const data = useData(reads)
  useHead({ title: data.value.rate.title })
  const [, setCacheControl] = useResponseHeader("cache-control")
  setCacheControl(`public, max-age=${data.value.rate.maxAge}`)
  return (
    <main>
      <h1>{data.value.rate.title}</h1>
    </main>
  )
})
