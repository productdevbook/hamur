import { ContentRenderer, useContentPage } from "@hamur/content/solid"

export default function DocsPage() {
  const page = useContentPage("docs")
  return <main>{page() ? <ContentRenderer value={page()!} /> : null}</main>
}
