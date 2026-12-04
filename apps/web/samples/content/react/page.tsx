import { ContentRenderer, useContentPage } from "@hamur/content/react"

export default function Page() {
  const page = useContentPage("docs")
  return <ContentRenderer value={page} />
}
