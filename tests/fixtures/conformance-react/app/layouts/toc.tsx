import { useMarkdownPage } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function TocLayout({ children }: { children?: ReactNode }) {
  const page = useMarkdownPage()
  return (
    <div>
      <header>Toc layout</header>
      <p>{`Frontmatter title: ${page?.frontmatter.title}`}</p>
      <p>{`Toc: ${page?.toc.map((link) => link.text).join("|")}`}</p>
      {children}
    </div>
  )
}
