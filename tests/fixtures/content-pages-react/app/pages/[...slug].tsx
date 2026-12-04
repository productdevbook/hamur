import { ContentRenderer, useContentPage } from "@hamur/content/react"

export default function Page() {
  const page = useContentPage("docs")
  return (
    <main>
      <ContentRenderer value={page} />
    </main>
  )
}
