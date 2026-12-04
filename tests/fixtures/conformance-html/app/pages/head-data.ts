import { useFetch, useHead, useSeoMeta } from "@hamur/adapter-html"

export default function HeadData(): string {
  const result = useFetch<number>("/api/n")
  useHead({ title: `Data ${result.data ?? "none"}` })
  useSeoMeta({ description: `seo-${result.data ?? "none"}` })
  return `<main><p>Head data: ${result.data ?? "none"}</p></main>`
}
