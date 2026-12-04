import { useFetch, useHead, useSeoMeta } from "@hamur/adapter-solid"

export default function HeadData() {
  const { data } = useFetch<number>("/api/n")
  useHead(() => ({ title: `Data ${data() ?? "none"}` }))
  useSeoMeta(() => ({ description: `seo-${data() ?? "none"}` }))
  return (
    <main>
      <p>{`Head data: ${data() ?? "none"}`}</p>
    </main>
  )
}
