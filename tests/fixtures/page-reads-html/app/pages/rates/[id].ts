import { param, read, useData, useHead, useResponseHeader } from "@hamur/adapter-html"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }

export default function Rate(): string {
  const { rate } = useData(reads)
  useHead({ title: rate.title })
  useResponseHeader("cache-control").value = `public, max-age=${rate.maxAge}`
  return `<main><h1>${rate.title}</h1></main>`
}
