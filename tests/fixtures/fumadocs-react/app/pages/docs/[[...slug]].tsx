import { useRoute } from "@hamur/adapter-react"
import type { Root } from "fumadocs-core/page-tree"
import { DocsLayout } from "fumadocs-ui/layouts/docs"
import { DocsBody, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page"

const pages = [
  { name: "Introduction", url: "/docs" },
  { name: "Installation", url: "/docs/install" },
  { name: "Usage", url: "/docs/usage" },
]

const tree: Root = {
  name: "Docs",
  children: pages.map((page) => ({ type: "page", name: page.name, url: page.url })),
}

export default function Page() {
  const path = useRoute().path
  const page = pages.find((item) => item.url === path)

  return (
    <DocsLayout nav={{ title: "Fixture docs" }} tree={tree}>
      <DocsPage>
        <DocsTitle>{`Page: ${page?.name}`}</DocsTitle>
        <DocsBody>
          <p>{`Body of ${page?.name}`}</p>
        </DocsBody>
      </DocsPage>
    </DocsLayout>
  )
}
