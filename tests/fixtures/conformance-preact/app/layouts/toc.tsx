import { useMarkdownPage } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"

export default function TocLayout({ children }: { children?: ComponentChildren }) {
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
