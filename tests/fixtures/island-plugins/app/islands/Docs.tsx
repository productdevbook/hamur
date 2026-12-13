import { useContentPage } from "@hamur/content/react"

export default function Docs() {
  const page = useContentPage("docs") as { title?: string } | undefined
  return <h2 id="docs">{page?.title}</h2>
}
