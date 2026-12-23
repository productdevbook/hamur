import { param, read, useData, useHead, useResponseHeader } from "@hamur/adapter-preact"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }

export default function Rate() {
  const { rate } = useData(reads)
  useHead({ title: rate.title })
  const [, setCacheControl] = useResponseHeader("cache-control")
  setCacheControl(`public, max-age=${rate.maxAge}`)
  return (
    <main>
      <h1>{rate.title}</h1>
    </main>
  )
}
