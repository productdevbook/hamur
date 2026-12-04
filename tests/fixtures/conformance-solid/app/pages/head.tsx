import { useHead } from "@hamur/adapter-solid"

export default function Page() {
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
}
