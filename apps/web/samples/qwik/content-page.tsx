import { component$ } from "@qwik.dev/core"
import { ContentRenderer, useContentPage } from "@hamur/content/qwik"

export default component$(() => {
  const page = useContentPage("docs")
  return <main>{page.value ? <ContentRenderer value={page.value} /> : null}</main>
})
