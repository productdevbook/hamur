import { ContentRenderer, useContentPage } from "@hamur/content/solid"

export default function Page() {
  const page = useContentPage("docs")
  return <main>{page() ? <ContentRenderer value={page()!} /> : null}</main>
}
