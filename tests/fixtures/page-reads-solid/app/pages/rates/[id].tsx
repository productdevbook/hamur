import { param, read, useData, useHead, useResponseHeader } from "@hamur/adapter-solid"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }

export default function Rate() {
  const data = useData(reads)
  useHead(() => ({ title: data().rate.title }))
  const [, setCacheControl] = useResponseHeader("cache-control")
  setCacheControl(`public, max-age=${data().rate.maxAge}`)
  return (
    <main>
      <h1>{data().rate.title}</h1>
    </main>
  )
}
